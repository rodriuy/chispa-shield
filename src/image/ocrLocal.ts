import type { AnalysisOptions, AnalysisResult, Detection } from '../types.js'
import { analyzeText } from '../index.js'
import { createWorkerWithTimeout, LocalProcessingTimeoutError, withTimeout } from './workerTimeout.js'

export interface OcrBox { x: number; y: number; width: number; height: number }
export interface ImageTextRegion { box: OcrBox; confidence: number; detection: Detection }
export interface LocalOcrOptions {
  /** Ruta del mismo origen a los archivos locales del worker, el núcleo de Tesseract y los datos de español. / Same-origin path to locally hosted Tesseract worker, core and Spanish traineddata files. */
  tesseractRoot: string
  textOptions?: AnalysisOptions
  minimumWordConfidence?: number
  maximumBytes?: number
  maximumPixels?: number
  timeoutMs?: number
}
export interface LocalOcrResult {
  status: 'analyzed' | 'blocked' | 'failed' | 'unsupported'
  supported: boolean
  analyzed: boolean
  /** El OCR por sí solo no sanitiza imágenes; la imagen sigue bloqueada para su transmisión. / OCR alone is not image sanitization; the image remains blocked for transmission. */
  imageBlocked: true
  transmittable: false
  width?: number
  height?: number
  detections: Detection[]
  regions: ImageTextRegion[]
  recognizedWordCount?: number
  textAnalysis?: AnalysisResult
  error?: { code: 'UNSUPPORTED_IMAGE' | 'INVALID_OPTIONS' | 'INVALID_LOCAL_ASSETS' | 'DECODE_FAILED' | 'OCR_FAILED' | 'LOW_CONFIDENCE' | 'TEXT_ANALYSIS_FAILED' | 'TIMEOUT'; message: string }
}
interface OcrWord { text: string; confidence: number; box: OcrBox }

const MAX_BYTES = 20 * 1024 * 1024
const MAX_PIXELS = 12_000_000
const DEFAULT_TIMEOUT_MS = 15_000

/** Reconoce texto en español localmente y convierte los rangos de Shield a coordenadas de la imagen. / Recognizes Spanish text locally and maps Shield spans back to image coordinates. */
export async function analyzeImageTextLocally(input: unknown, options: LocalOcrOptions): Promise<LocalOcrResult> {
  if (!options || typeof options !== 'object') return fail('failed', 'INVALID_OPTIONS', 'OCR options are required.', true)
  const requestedMaxPixels = options.maximumPixels ?? MAX_PIXELS
  const requestedMaxBytes = options.maximumBytes ?? MAX_BYTES
  const minConfidence = options.minimumWordConfidence ?? 0.25
  const maxPixels = Math.min(requestedMaxPixels, MAX_PIXELS)
  const maxBytes = Math.min(requestedMaxBytes, MAX_BYTES)
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  if (!Number.isSafeInteger(requestedMaxPixels) || requestedMaxPixels <= 0 || !Number.isSafeInteger(requestedMaxBytes) || requestedMaxBytes <= 0 || !Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isFinite(minConfidence) || minConfidence < 0.25 || minConfidence > 1) {
    return fail('failed', 'INVALID_OPTIONS', 'Image limits and time budget must be positive finite values.', true)
  }
  if (!(input instanceof Blob) || !['image/png', 'image/jpeg'].includes(input.type) || input.size === 0 || input.size > maxBytes) {
    return fail('unsupported', 'UNSUPPORTED_IMAGE', 'Only bounded PNG and JPEG images are supported.', false)
  }
  const headerDimensions = await readImageDimensions(input)
  if (!headerDimensions) return fail('unsupported', 'UNSUPPORTED_IMAGE', 'Image header is malformed or unsupported.', false)
  if (headerDimensions.width * headerDimensions.height > maxPixels) {
    return fail('blocked', 'UNSUPPORTED_IMAGE', 'Image dimensions exceed the configured limit.', true, headerDimensions)
  }
  if (!isLocalUrl(options?.tesseractRoot)) return fail('blocked', 'INVALID_LOCAL_ASSETS', 'Spanish OCR assets must be served locally from the application origin.', true)

  const startedAt = now()
  let bitmap: ImageBitmap | undefined
  let worker: import('tesseract.js').Worker | undefined
  let recognizedText = ''
  let words: OcrWord[] = []
  try {
    bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' })
    const { width, height } = bitmap
    if (!width || !height || width * height !== headerDimensions.width * headerDimensions.height) return fail('blocked', 'DECODE_FAILED', 'Decoded dimensions do not match the image header.', true)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) return fail('blocked', 'DECODE_FAILED', 'A local image processing canvas is unavailable.', true)
    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0)

    const tesseractModule = await import('tesseract.js')
    const tesseract = tesseractModule.default ?? tesseractModule
    const root = options.tesseractRoot.replace(/\/$/, '')
    worker = await createWorkerWithTimeout(tesseract.createWorker('spa', 1, {
      workerPath: `${root}/worker.min.js`,
      corePath: `${root}/core`,
      langPath: `${root}/lang`,
      gzip: true,
      cacheMethod: 'none',
      logger: () => undefined
    }), timeoutMs)
    const ocr = await withTimeout(worker.recognize(canvas, {}, { blocks: true }), timeoutMs)
    words = (ocr.data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) => line.words)))
      .filter((word) => word.text.trim().length > 0)
      .map((word) => ({
        text: word.text,
        confidence: word.confidence / 100,
        box: { x: word.bbox.x0, y: word.bbox.y0, width: word.bbox.x1 - word.bbox.x0, height: word.bbox.y1 - word.bbox.y0 }
      }))
    if (words.some((word) => !Number.isFinite(word.confidence) || word.confidence < minConfidence)) {
      return fail('blocked', 'LOW_CONFIDENCE', 'OCR returned text below the configured confidence threshold.', true, { width, height })
    }

    const offsets: Array<{ start: number; end: number; word: OcrWord }> = []
    for (const word of words) {
      if (recognizedText) recognizedText += ' '
      const start = recognizedText.length
      recognizedText += word.text
      offsets.push({ start, end: recognizedText.length, word })
    }
    const textAnalysis = await analyzeText(recognizedText, options.textOptions)
    if (!textAnalysis.supported || !textAnalysis.analyzed) return fail('blocked', 'TEXT_ANALYSIS_FAILED', 'OCR output could not be analyzed by the Shield text engine.', true, { width, height })
    if (now() - startedAt > timeoutMs) return fail('blocked', 'TIMEOUT', 'Local OCR exceeded its time budget.', true, { width, height })

    const regions: ImageTextRegion[] = []
    for (const detection of textAnalysis.detections) {
      const intersecting = offsets.filter((offset) => offset.start < detection.end && offset.end > detection.start)
      if (intersecting.length === 0) return fail('blocked', 'TEXT_ANALYSIS_FAILED', 'A text detection could not be mapped to image coordinates.', true, { width, height })
      regions.push({ box: union(intersecting.map((offset) => offset.word.box)), confidence: Math.min(...intersecting.map((offset) => offset.word.confidence)), detection })
    }
    return { status: textAnalysis.blocked ? 'blocked' : 'analyzed', supported: true, analyzed: true, imageBlocked: true, transmittable: false, width, height, recognizedWordCount: words.length, detections: textAnalysis.detections, regions, textAnalysis }
  } catch (error) {
    if (error instanceof LocalProcessingTimeoutError) return fail('failed', 'TIMEOUT', 'Local Spanish OCR exceeded its time budget.', true)
    return fail('blocked', 'OCR_FAILED', 'Local Spanish OCR failed.', true)
  } finally {
    recognizedText = ''
    words = []
    bitmap?.close()
    await worker?.terminate().catch(() => undefined)
  }
}

async function readImageDimensions(blob: Blob): Promise<{ width: number; height: number } | undefined> {
  const bytes = new Uint8Array(await blob.slice(0, 64 * 1024).arrayBuffer())
  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (pngSignature.every((byte, index) => bytes[index] === byte)) {
    if (bytes.length < 24 || readU32(bytes, 8) !== 13 || ascii(bytes, 12, 4) !== 'IHDR') return undefined
    const width = readU32(bytes, 16)
    const height = readU32(bytes, 20)
    return width > 0 && height > 0 ? { width, height } : undefined
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined

  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
  let offset = 2
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return undefined
    while (bytes[offset] === 0xff) offset += 1
    if (offset >= bytes.length) return undefined
    const marker = bytes[offset++]
    if (marker === 0xd9 || marker === 0xda) break
    if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7) continue
    if (offset + 2 > bytes.length) return undefined
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1]
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return undefined
    if (startOfFrame.has(marker)) {
      if (segmentLength < 7) return undefined
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4]
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6]
      return width > 0 && height > 0 ? { width, height } : undefined
    }
    offset += segmentLength
  }
  return undefined
}
function readU32(bytes: Uint8Array, offset: number): number { return bytes[offset] * 0x1000000 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3] }
function ascii(bytes: Uint8Array, offset: number, length: number): string { return String.fromCharCode(...bytes.subarray(offset, offset + length)) }
function isLocalUrl(value: string): boolean {
  try {
    if (!globalThis.location || !value.startsWith('/')) return false
    const url = new URL(value, globalThis.location.href)
    return url.origin === globalThis.location.origin && ['http:', 'https:'].includes(url.protocol)
  } catch { return false }
}
function union(boxes: OcrBox[]): OcrBox {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x, y, width: right - x, height: bottom - y }
}
function fail(status: LocalOcrResult['status'], code: NonNullable<LocalOcrResult['error']>['code'], message: string, supported: boolean, dimensions?: { width: number; height: number }): LocalOcrResult {
  return { status, supported, analyzed: false, imageBlocked: true, transmittable: false, ...dimensions, detections: [], regions: [], error: { code, message } }
}
function now(): number { return globalThis.performance?.now() ?? Date.now() }
