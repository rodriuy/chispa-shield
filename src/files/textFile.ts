import type { AnalysisResult } from '../types.js'
import { analyzeText } from '../index.js'
import { actionFor, createPolicy } from '../policy.js'
import { sanitize } from '../sanitize.js'
import type { FileAnalysisOptions, FileAnalysisResult } from './contracts.js'
import { MAX_DOCUMENT_BYTES, MAX_TEXT_DOCUMENT_CHARACTERS } from './contracts.js'

type TextEncoding = 'utf-8' | 'utf-16le' | 'utf-16be'

interface DecodedText {
  text: string
  encoding: TextEncoding
  bom: Uint8Array
}

export async function analyzeTextFile(input: Uint8Array, options: FileAnalysisOptions = {}): Promise<FileAnalysisResult> {
  if (!(input instanceof Uint8Array)) return failure('INVALID_INPUT', 'A byte array is required.', 'txt')
  if (options.maximumBytes !== undefined && (!Number.isSafeInteger(options.maximumBytes) || options.maximumBytes <= 0)) {
    return failure('INVALID_INPUT', 'The maximum byte limit must be positive.', 'txt')
  }
  if (options.timeoutMs !== undefined && (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)) {
    return failure('INVALID_INPUT', 'The processing time limit must be positive.', 'txt', input.byteLength)
  }
  const maxBytes = Math.min(options.maximumBytes ?? MAX_DOCUMENT_BYTES, MAX_DOCUMENT_BYTES)
  if (input.byteLength > maxBytes) return failure('FILE_TOO_LARGE', 'The text file exceeds the configured size limit.', 'txt', input.byteLength)

  let decoded: DecodedText
  try {
    decoded = decodeText(input)
  } catch (error) {
    return failure(error instanceof UnsupportedEncodingError ? 'ENCODING_UNSUPPORTED' : 'INVALID_INPUT', 'The text encoding is unsupported or invalid.', 'txt', input.byteLength)
  }
  if (decoded.text.length > MAX_TEXT_DOCUMENT_CHARACTERS) {
    return failure('FILE_TOO_LARGE', 'The text file exceeds the character limit.', 'txt', input.byteLength)
  }
  if (decoded.text.includes('\u0000')) return failure('UNSUPPORTED_CONTENT', 'The text file contains unsupported binary content.', 'txt', input.byteLength)

  const analysis = await analyzeText(decoded.text, options)
  const base = resultFromAnalysis(analysis, 'txt', input.byteLength)
  if (!analysis.analyzed || analysis.status !== 'analyzed') return base
  const policy = options.policy ?? createPolicy()
  if (analysis.detections.some((detection) => actionFor(detection, policy) === 'block')) {
    return { ...base, status: 'blocked', blocked: true, error: { code: 'POLICY_BLOCK', message: 'Policy requires blocking this document.' } }
  }

  if (!options.sanitizationMode) return base
  const sanitized = await sanitize(decoded.text, analysis.detections, policy, {
    ...options,
    mode: options.sanitizationMode,
    pseudonyms: options.pseudonyms
  })
  if (sanitized.status !== 'sanitized' || sanitized.text === undefined) {
    return { ...base, status: sanitized.status === 'blocked' ? 'blocked' : 'failed', blocked: true, error: { code: sanitized.status === 'blocked' ? 'POLICY_BLOCK' : 'ANALYSIS_FAILED', message: 'The text document could not be sanitized safely.' } }
  }

  const verification = await analyzeText(sanitized.text, options)
  if (verification.status !== 'analyzed' || verification.detections.some((detection) => actionFor(detection, policy) !== 'allow')) {
    return { ...base, status: 'blocked', blocked: true, remainingDetections: verification.detections, error: { code: 'POLICY_BLOCK', message: 'Sensitive content remains after sanitization.' } }
  }
  const unchanged = sanitized.text === decoded.text
  const sanitizedBytes = unchanged ? input.slice() : encodeText(sanitized.text, decoded.encoding, decoded.bom)
  return {
    ...base,
    status: unchanged ? 'analyzed' : 'sanitized',
    blocked: false,
    remainingDetections: verification.detections,
    ...(sanitizedBytes ? { sanitizedBytes } : {})
  }
}

export function decodeText(input: Uint8Array): DecodedText {
  let encoding: TextEncoding = 'utf-8'
  let bom = new Uint8Array()
  let payload = input
  if (startsWith(input, [0xef, 0xbb, 0xbf])) {
    bom = input.slice(0, 3)
    payload = input.subarray(3)
  } else if (startsWith(input, [0xff, 0xfe])) {
    encoding = 'utf-16le'
    bom = input.slice(0, 2)
    payload = input.subarray(2)
  } else if (startsWith(input, [0xfe, 0xff])) {
    encoding = 'utf-16be'
    bom = input.slice(0, 2)
    payload = input.subarray(2)
  }
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(payload)
    if ((encoding === 'utf-16le' || encoding === 'utf-16be') && payload.byteLength % 2 !== 0) throw new UnsupportedEncodingError()
    return { text, encoding, bom }
  } catch {
    throw new UnsupportedEncodingError()
  }
}

export function encodeText(text: string, encoding: TextEncoding, bom: Uint8Array = new Uint8Array()): Uint8Array {
  let body: Uint8Array
  if (encoding === 'utf-8') body = new TextEncoder().encode(text)
  else {
    body = new Uint8Array(text.length * 2)
    for (let index = 0; index < text.length; index += 1) {
      const codeUnit = text.charCodeAt(index)
      const lowIndex = encoding === 'utf-16le' ? index * 2 : index * 2 + 1
      const highIndex = encoding === 'utf-16le' ? index * 2 + 1 : index * 2
      body[lowIndex] = codeUnit & 0xff
      body[highIndex] = codeUnit >>> 8
    }
  }
  const output = new Uint8Array(bom.byteLength + body.byteLength)
  output.set(bom)
  output.set(body, bom.byteLength)
  return output
}

export function resultFromAnalysis(analysis: AnalysisResult, format: 'txt' | 'csv', inputBytes: number): FileAnalysisResult {
  const locations = analysis.detections.map((detection) => ({
    category: detection.category,
    start: detection.start,
    end: detection.end
  }))
  return {
    status: analysis.status === 'blocked' ? 'blocked' : analysis.status === 'failed' ? 'failed' : analysis.status === 'unsupported' ? 'unsupported' : 'analyzed',
    supported: analysis.supported,
    analyzed: analysis.analyzed,
    blocked: analysis.blocked,
    transmittable: false,
    format,
    detections: analysis.detections,
    locations,
    remainingDetections: [],
    coverage: analysis.coverage,
    inputBytes,
    error: analysis.error ? { code: analysis.error.code === 'TIMEOUT' ? 'TIMEOUT' : analysis.error.code === 'UNSUPPORTED_CONTENT' ? 'UNSUPPORTED_CONTENT' : 'ANALYSIS_FAILED', message: analysis.error.message } : undefined
  }
}

export function failure(code: NonNullable<FileAnalysisResult['error']>['code'], message: string, format: 'txt' | 'csv', inputBytes?: number): FileAnalysisResult {
  return {
    status: code === 'UNSUPPORTED_CONTENT' || code === 'ENCODING_UNSUPPORTED' ? 'unsupported' : code === 'POLICY_BLOCK' || code === 'FILE_TOO_LARGE' || code === 'TIMEOUT' ? 'blocked' : 'failed',
    supported: code !== 'UNSUPPORTED_CONTENT' && code !== 'ENCODING_UNSUPPORTED',
    analyzed: false,
    blocked: true,
    transmittable: false,
    format,
    detections: [],
    locations: [],
    remainingDetections: [],
    coverage: [],
    ...(inputBytes === undefined ? {} : { inputBytes }),
    error: { code, message }
  }
}

export class UnsupportedEncodingError extends Error {}

function startsWith(input: Uint8Array, prefix: number[]): boolean {
  return prefix.every((byte, index) => input[index] === byte)
}
