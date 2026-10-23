import type { AnalysisOptions, Category, Detection, DetectorCoverage, SanitizationMode } from '../types.js'
import type { MemoryPseudonymMap } from '../sanitize.js'

export type FileFormat = 'txt' | 'csv' | 'pdf' | 'unknown'

export interface FileDetectionLocation {
  page?: number
  row?: number
  column?: number
  header?: string
  category: Category
  start?: number
  end?: number
  box?: { x: number; y: number; width: number; height: number }
}

export interface FileAnalysisResult {
  status: 'analyzed' | 'sanitized' | 'unsupported' | 'blocked' | 'failed'
  supported: boolean
  analyzed: boolean
  blocked: boolean
  transmittable: false
  format: FileFormat
  detections: Detection[]
  locations: FileDetectionLocation[]
  remainingDetections: Detection[]
  coverage: DetectorCoverage[]
  inputBytes?: number
  pageCount?: number
  /** Solo es una copia de diagnóstico local; nunca representa autorización para transmitir. / Local diagnostic candidate only. It never represents approval for transmission. */
  sanitizedBytes?: Uint8Array
  error?: {
    code:
      | 'INVALID_INPUT'
      | 'UNSUPPORTED_CONTENT'
      | 'ENCODING_UNSUPPORTED'
      | 'FILE_TOO_LARGE'
      | 'ANALYSIS_FAILED'
      | 'POLICY_BLOCK'
      | 'CSV_INVALID'
      | 'PDF_INVALID'
      | 'PDF_ENCRYPTED'
      | 'PDF_LIMIT_EXCEEDED'
      | 'PDF_WORKER_UNCONFIGURED'
      | 'PDF_OCR_UNAVAILABLE'
      | 'PDF_OCR_UNCERTAIN'
      | 'PDF_VISUAL_CONTENT_UNSUPPORTED'
      | 'PDF_LAYER_MISMATCH'
      | 'PDF_SANITIZATION_FAILED'
      | 'TIMEOUT'
    message: string
  }
}

export interface FileAnalysisOptions extends AnalysisOptions {
  format?: Exclude<FileFormat, 'unknown'>
  fileName?: string
  mimeType?: string
  maximumBytes?: number
  sanitizationMode?: SanitizationMode
  pseudonyms?: MemoryPseudonymMap
  pdf?: {
    /** Obligatorio en navegadores; debe resolver a un worker servido desde el origen actual. / Required in browsers; must resolve to a worker served from the current origin. */
    workerSrc?: string
    /** Rutas locales del mismo origen para el módulo OCR existente en español. / Same-origin local paths for the existing Spanish OCR module. */
    tesseractRoot?: string
    minimumWordConfidence?: number
    maximumPages?: number
    maximumPixelsPerPage?: number
    maximumTotalPixels?: number
  }
}

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024
export const MAX_TEXT_DOCUMENT_CHARACTERS = 20_000
export const MAX_CSV_ROWS = 2_000
export const MAX_CSV_COLUMNS = 100
export const MAX_CSV_CELL_CHARACTERS = 20_000
export const MAX_PDF_PAGES = 20
export const MAX_PDF_PAGE_PIXELS = 4_000_000
export const MAX_PDF_TOTAL_PIXELS = 20_000_000
