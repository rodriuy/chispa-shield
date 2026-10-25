import type { FileAnalysisOptions, FileAnalysisResult, FileFormat } from './contracts.js'
import { MAX_DOCUMENT_BYTES } from './contracts.js'
import { analyzeCsvFile } from './csvFile.js'
import { analyzePdfFile } from './pdfFile.js'
import { analyzeTextFile } from './textFile.js'

/** Analiza localmente bytes de documentos dentro de límites. Los resultados y archivos nunca autorizan la transmisión. / Analyzes bounded document bytes locally. Results and artifacts are never transmission approval. */
export async function analyzeFile(input: unknown, options: FileAnalysisOptions = {}): Promise<FileAnalysisResult> {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    return { status: 'failed', supported: false, analyzed: false, blocked: true, transmittable: false, format: 'unknown',
      detections: [], locations: [], remainingDetections: [], coverage: [],
      error: { code: 'INVALID_INPUT', message: 'Invalid file analysis options.' } }
  }
  if (options.format !== undefined && !['txt', 'csv', 'pdf'].includes(options.format)) return unknownFile(0)
  if (options.maximumBytes !== undefined && (!Number.isSafeInteger(options.maximumBytes) || options.maximumBytes <= 0)) {
    return { status: 'failed', supported: false, analyzed: false, blocked: true, transmittable: false, format: 'unknown',
      detections: [], locations: [], remainingDetections: [], coverage: [],
      error: { code: 'INVALID_INPUT', message: 'The maximum byte limit must be a positive integer.' } }
  }
  let bytes: Uint8Array
  let fileName = options.fileName
  let mimeType = options.mimeType
  if (input instanceof Uint8Array) bytes = input
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input)
  else if (typeof Blob !== 'undefined' && input instanceof Blob) {
    if (typeof File !== 'undefined' && input instanceof File) fileName ??= input.name
    mimeType ??= input.type
    if (input.size > Math.min(options.maximumBytes ?? MAX_DOCUMENT_BYTES, MAX_DOCUMENT_BYTES)) {
      return { status: 'blocked', supported: true, analyzed: false, blocked: true, transmittable: false,
        format: options.format ?? formatFromName(fileName) ?? formatFromMime(mimeType) ?? 'unknown',
        detections: [], locations: [], remainingDetections: [], coverage: [], inputBytes: input.size,
        error: { code: 'FILE_TOO_LARGE', message: 'The document exceeds the configured size limit.' } }
    }
    try {
      bytes = new Uint8Array(await input.arrayBuffer())
    } catch {
      return { status: 'failed', supported: true, analyzed: false, blocked: true, transmittable: false,
        format: options.format ?? formatFromName(fileName) ?? formatFromMime(mimeType) ?? 'unknown',
        detections: [], locations: [], remainingDetections: [], coverage: [], inputBytes: input.size,
        error: { code: 'INVALID_INPUT', message: 'The document could not be read locally.' } }
    }
  } else return unknownFile(0)

  const format = resolveFormat(bytes, fileName, mimeType, options.format)
  if (format === 'unknown') return unknownFile(bytes.byteLength)
  if (format === 'pdf') return analyzePdfFile(bytes, { ...options, fileName, mimeType })
  if (format === 'csv') return analyzeCsvFile(bytes, { ...options, fileName, mimeType })
  return analyzeTextFile(bytes, { ...options, fileName, mimeType })
}

function resolveFormat(bytes: Uint8Array, fileName?: string, mimeType?: string, explicit?: FileAnalysisOptions['format']): FileFormat {
  const declared = explicit ?? formatFromName(fileName) ?? formatFromMime(mimeType)
  const pdfMagic = bytes.length >= 5 && new TextDecoder('ascii').decode(bytes.subarray(0, 5)) === '%PDF-'
  if (pdfMagic) return declared && declared !== 'pdf' ? 'unknown' : 'pdf'
  if (declared === 'pdf') return 'unknown'
  return declared ?? 'unknown'
}

function formatFromName(fileName?: string): FileFormat | undefined {
  const extension = fileName?.split(/[?#]/u, 1)[0]?.split('.').at(-1)?.toLocaleLowerCase('en')
  if (extension === 'txt' || extension === 'csv' || extension === 'pdf') return extension
  return undefined
}

function formatFromMime(mimeType?: string): FileFormat | undefined {
  const normalized = mimeType?.split(';', 1)[0]?.trim().toLocaleLowerCase('en')
  if (normalized === 'text/plain') return 'txt'
  if (normalized === 'text/csv' || normalized === 'application/csv') return 'csv'
  if (normalized === 'application/pdf') return 'pdf'
  return undefined
}

function unknownFile(inputBytes: number): FileAnalysisResult {
  return {
    status: 'unsupported', supported: false, analyzed: false, blocked: true, transmittable: false,
    format: 'unknown', detections: [], locations: [], remainingDetections: [], coverage: [], inputBytes,
    error: { code: 'UNSUPPORTED_CONTENT', message: 'The document format is not supported.' }
  }
}
