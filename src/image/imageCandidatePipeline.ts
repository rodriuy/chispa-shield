import { analyzeImageTextLocally, type ImageTextRegion, type LocalOcrOptions } from './ocrLocal.js'
import { detectFacesLocally, type FaceDetection, type FaceDetectionOptions } from './faceLocal.js'
import { createRedactedImageCandidate } from './candidateRedaction.js'

export interface ImageCandidateOptions { ocr: LocalOcrOptions; faces: FaceDetectionOptions }
export interface ImageCandidateDetection {
  source: 'ocr' | 'face'
  category?: string
  box: { x: number; y: number; width: number; height: number }
  confidence?: number
}
export interface ImageCandidatePipelineResult {
  status: 'blocked' | 'failed'
  analyzed: boolean
  supported: boolean
  blocked: true
  imageBlocked: true
  transmittable: false
  recognizedWordCount?: number
  ocrOutcome?: 'unsupported' | 'processing_error' | 'uncertain' | 'analysis_failed' | 'sensitive_detected' | 'policy_blocked' | 'analyzed_no_sensitive_text'
  ocrErrorCode?: NonNullable<Awaited<ReturnType<typeof analyzeImageTextLocally>>['error']>['code']
  detections: ImageCandidateDetection[]
  candidate?: Blob
  redactedRegions?: Array<{ x: number; y: number; width: number; height: number }>
  error?: 'OCR_UNSUPPORTED' | 'OCR_PROCESSING_FAILED' | 'OCR_UNCERTAIN' | 'OCR_ANALYSIS_FAILED' | 'FACE_ANALYSIS_FAILED' | 'DECODE_FAILED' | 'REDACTION_FAILED'
}

/** Ejecuta OCR y detección de cajas faciales sobre los mismos píxeles decodificados; este resultado experimental no puede transmitirse. / Runs OCR and face-box detection over the same decoded pixels; this experimental result cannot be transmitted. */
export async function createLocalImageCandidate(input: unknown, options: ImageCandidateOptions): Promise<ImageCandidatePipelineResult> {
  if (!(input instanceof Blob) || !options || typeof options !== 'object') return fail('DECODE_FAILED', false)
  const ocr = await analyzeImageTextLocally(input, options.ocr)
  if (!ocr.analyzed || !ocr.supported) {
    const outcome = classifyOcrResult(ocr)
    const error = outcome === 'unsupported' ? 'OCR_UNSUPPORTED'
      : outcome === 'uncertain' ? 'OCR_UNCERTAIN'
        : outcome === 'analysis_failed' ? 'OCR_ANALYSIS_FAILED'
          : 'OCR_PROCESSING_FAILED'
    return fail(error, ocr.supported, [], outcome, ocr.error?.code)
  }

  let bitmap: ImageBitmap | undefined
  try {
    bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' })
    const ocrOutcome = classifyOcrResult(ocr)
    if (bitmap.width !== ocr.width || bitmap.height !== ocr.height || bitmap.width * bitmap.height > 12_000_000) return fail('DECODE_FAILED', true, [], ocrOutcome, ocr.error?.code)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!context) return fail('DECODE_FAILED', true, [], ocrOutcome, ocr.error?.code)
    context.drawImage(bitmap, 0, 0)
    const faceResult = await detectFacesLocally(canvas, options.faces)
    if (!faceResult.analyzed || faceResult.status !== 'analyzed') return fail('FACE_ANALYSIS_FAILED', true, [], ocrOutcome, ocr.error?.code)

    const detections = [...ocr.regions.map(toOcrDetection), ...faceResult.faces.map(toFaceDetection)]
    const redacted = await createRedactedImageCandidate(canvas, detections.map(({ box }) => box))
    if (!redacted.blob || redacted.status !== 'candidate') return fail('REDACTION_FAILED', true, detections, ocrOutcome, ocr.error?.code)
    return { status: 'blocked', analyzed: true, supported: true, blocked: true, imageBlocked: true, transmittable: false, recognizedWordCount: ocr.recognizedWordCount, ocrOutcome, detections, candidate: redacted.blob, redactedRegions: redacted.regionsApplied }
  } catch {
    return fail('DECODE_FAILED', true)
  } finally {
    bitmap?.close()
  }
}

function toOcrDetection(region: ImageTextRegion): ImageCandidateDetection {
  return { source: 'ocr', category: region.detection.category, box: region.box, confidence: region.confidence }
}
function toFaceDetection(detection: FaceDetection): ImageCandidateDetection {
  return { source: 'face', box: detection.box, confidence: detection.confidence }
}
export function classifyOcrResult(ocr: Awaited<ReturnType<typeof analyzeImageTextLocally>>): NonNullable<ImageCandidatePipelineResult['ocrOutcome']> {
  if (!ocr.supported || ocr.status === 'unsupported') return 'unsupported'
  if (ocr.analyzed) {
    if (ocr.detections.length > 0) return 'sensitive_detected'
    if (ocr.textAnalysis?.blocked) return 'policy_blocked'
    return 'analyzed_no_sensitive_text'
  }
  if (ocr.error?.code === 'LOW_CONFIDENCE') return 'uncertain'
  if (ocr.error?.code === 'TEXT_ANALYSIS_FAILED') return 'analysis_failed'
  return 'processing_error'
}

function fail(error: NonNullable<ImageCandidatePipelineResult['error']>, supported: boolean, detections: ImageCandidateDetection[] = [], ocrOutcome?: ImageCandidatePipelineResult['ocrOutcome'], ocrErrorCode?: ImageCandidatePipelineResult['ocrErrorCode']): ImageCandidatePipelineResult {
  return { status: 'failed', analyzed: false, supported, blocked: true, imageBlocked: true, transmittable: false, detections, error, ocrOutcome, ocrErrorCode }
}
