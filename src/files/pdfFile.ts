import type { AnalysisOptions, Detection } from '../types.js'
import { analyzeText } from '../index.js'
import { analyzeImageTextLocally, type LocalOcrOptions, type LocalOcrResult } from '../image/ocrLocal.js'
import { actionFor, createPolicy } from '../policy.js'
import { type FileAnalysisOptions, type FileAnalysisResult, MAX_DOCUMENT_BYTES, MAX_PDF_PAGE_PIXELS, MAX_PDF_PAGES, MAX_PDF_TOTAL_PIXELS, MAX_TEXT_DOCUMENT_CHARACTERS } from './contracts.js'

const PDF_TIMEOUT_MS = 60_000
const PDF_RENDER_SCALE = 1.5
const REDACTION_MARGIN_PX = 8
const safeTextOps = [
  'dependency', 'save', 'restore', 'transform', 'beginText', 'endText', 'setCharSpacing', 'setWordSpacing',
  'setHScale', 'setLeading', 'setFont', 'setTextRenderingMode', 'setTextRise', 'moveText',
  'setLeadingMoveText', 'setTextMatrix', 'nextLine', 'showText', 'showSpacedText', 'setCharWidth',
  'setCharWidthAndBounds', 'beginMarkedContent', 'beginMarkedContentProps', 'endMarkedContent',
  'setFillRGBColor', 'setFillGray', 'setFillCMYKColor'
] as const

type PdfJsModule = typeof import('pdfjs-dist')
type PdfJsDocument = Awaited<ReturnType<PdfJsModule['getDocument']>['promise']>
type TextSegment = { start: number; end: number; x: number; y: number; width: number; height: number }

/** El soporte PDF es un flujo candidato exclusivamente local; ningún resultado de este módulo puede transmitirse. / PDF support is a local-only candidate pipeline; no result from this module can be transmitted. */
export function analyzePdfFile(input: Uint8Array, options: FileAnalysisOptions): Promise<FileAnalysisResult> {
  return processPdfFile(input, options, analyzeImageTextLocally)
}

async function processPdfFile(
  input: Uint8Array,
  options: FileAnalysisOptions,
  ocrAnalyzer: (input: unknown, options: LocalOcrOptions) => Promise<LocalOcrResult>
): Promise<FileAnalysisResult> {
  if (options.maximumBytes !== undefined && (!Number.isSafeInteger(options.maximumBytes) || options.maximumBytes <= 0)) {
    return fail('blocked', 'INVALID_INPUT', 'The maximum byte limit must be a positive integer.', true, input.byteLength)
  }
  const maximumBytes = Math.min(options.maximumBytes ?? MAX_DOCUMENT_BYTES, MAX_DOCUMENT_BYTES)
  if (input.byteLength === 0 || input.byteLength > maximumBytes) {
    return fail('blocked', 'FILE_TOO_LARGE', 'PDF size is empty or exceeds its limit.', true, input.byteLength)
  }
  if (!hasPdfHeader(input)) return fail('unsupported', 'UNSUPPORTED_CONTENT', 'Input is not a supported PDF.', false, input.byteLength)
  if (!options.pdf?.tesseractRoot) return fail('blocked', 'PDF_OCR_UNAVAILABLE', 'Local Spanish OCR assets are not configured.', true, input.byteLength)
  if (!hasCanvasRuntime()) return fail('unsupported', 'UNSUPPORTED_CONTENT', 'PDF rendering requires a browser canvas runtime.', false, input.byteLength)

  let pdfJs: PdfJsModule
  let pdfDocument: PdfJsDocument | undefined
  let loadingTask: ReturnType<PdfJsModule['getDocument']> | undefined
  let outputDocument: import('pdf-lib').PDFDocument | undefined
  let currentText = ''
  let allDetections: Detection[] = []
  const pageRecords: Array<{ page: number; width: number; height: number; imageBytes: Uint8Array }> = []
  const locations: FileAnalysisResult['locations'] = []
  const coverage: FileAnalysisResult['coverage'] = []
  const startedAt = now()
  const timeoutMs = Math.min(options.timeoutMs ?? PDF_TIMEOUT_MS, PDF_TIMEOUT_MS)
  const maximumPages = Math.min(options.pdf?.maximumPages ?? MAX_PDF_PAGES, MAX_PDF_PAGES)
  const maximumPagePixels = Math.min(options.pdf?.maximumPixelsPerPage ?? MAX_PDF_PAGE_PIXELS, MAX_PDF_PAGE_PIXELS)
  const maximumTotalPixels = Math.min(options.pdf?.maximumTotalPixels ?? MAX_PDF_TOTAL_PIXELS, MAX_PDF_TOTAL_PIXELS)
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isSafeInteger(maximumPages) || maximumPages <= 0 || !Number.isSafeInteger(maximumPagePixels) || maximumPagePixels <= 0 || !Number.isSafeInteger(maximumTotalPixels) || maximumTotalPixels <= 0) {
    return fail('blocked', 'PDF_LIMIT_EXCEEDED', 'PDF processing limits must be positive finite values.', true, input.byteLength)
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    pdfJs = await import('pdfjs-dist')
    if (!configureLocalWorker(pdfJs, options.pdf?.workerSrc)) {
      return fail('blocked', 'PDF_WORKER_UNCONFIGURED', 'PDF.js worker must be served from the application origin.', true, input.byteLength)
    }
    const activeLoadingTask = pdfJs.getDocument({
      data: input.slice(),
      stopAtErrors: true,
      enableXfa: false,
      disableAutoFetch: true,
      disableStream: true,
      useSystemFonts: false,
      verbosity: pdfJs.VerbosityLevel.ERRORS
    })
    loadingTask = activeLoadingTask
    timer = setTimeout(() => { void activeLoadingTask.destroy() }, timeoutMs)
    pdfDocument = await activeLoadingTask.promise

    if (pdfDocument.numPages < 1 || pdfDocument.numPages > maximumPages) {
      return fail('blocked', 'PDF_LIMIT_EXCEEDED', 'PDF page count exceeds its configured limit.', true, input.byteLength, pdfDocument.numPages)
    }
    const [attachments, jsActions, fields, openAction] = await Promise.all([
      pdfDocument.getAttachments(), pdfDocument.getJSActions(), pdfDocument.getFieldObjects(), pdfDocument.getOpenAction()
    ])
    const [permissions, inputMetadata] = await Promise.all([pdfDocument.getPermissions(), pdfDocument.getMetadata()])
    const inputInfo = inputMetadata.info as Record<string, unknown>
    if (permissions !== null || typeof inputInfo.EncryptFilterName === 'string' && inputInfo.EncryptFilterName !== '') {
      return fail('blocked', 'PDF_ENCRYPTED', 'Encrypted PDFs are not supported.', true, input.byteLength, pdfDocument.numPages)
    }
    if (attachments?.size || jsActions?.size || fields && Object.keys(fields).length > 0 || openAction) {
      return fail('blocked', 'PDF_VISUAL_CONTENT_UNSUPPORTED', 'PDF contains active or embedded content that is not supported.', true, input.byteLength, pdfDocument.numPages)
    }

    const pdfPolicy = options.policy ?? createPolicy()
    const textOptions: AnalysisOptions = { ...options, policy: pdfPolicy, contextual: true }
    let totalPixels = 0
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      assertWithinBudget(startedAt, timeoutMs)
      const page = await pdfDocument.getPage(pageNumber)
      const annotations = await page.getAnnotations({ intent: 'display' })
      if (annotations.length > 0) return fail('blocked', 'PDF_VISUAL_CONTENT_UNSUPPORTED', 'PDF annotations and interactive elements are not supported.', true, input.byteLength, pdfDocument.numPages)

      const operatorList = await page.getOperatorList({ intent: 'display' })
      const safeOperationIds = new Set(safeTextOps.map((name) => pdfJs.OPS[name]))
      if (operatorList.fnArray.some((operation) => !safeOperationIds.has(operation))) {
        return fail('blocked', 'PDF_VISUAL_CONTENT_UNSUPPORTED', 'PDF page contains images or non-text drawing operations that cannot be safely analyzed.', true, input.byteLength, pdfDocument.numPages)
      }

      const textContent = await page.getTextContent({ includeMarkedContent: false })
      let pageText = ''
      const textSegments: TextSegment[] = []
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str) continue
        if (pageText) pageText += ' '
        const start = pageText.length
        pageText += item.str
        const x = Number(item.transform[4])
        const y = Number(item.transform[5])
        if (![x, y, item.width, item.height].every(Number.isFinite) || item.width <= 0 || item.height <= 0) {
          return fail('blocked', 'PDF_LAYER_MISMATCH', 'Extracted text coordinates could not be verified.', true, input.byteLength, pdfDocument.numPages)
        }
        textSegments.push({ start, end: pageText.length, x, y, width: item.width, height: item.height })
      }
      if (currentText.length > 0) currentText += '\n'
      currentText += pageText
      if (currentText.length > MAX_TEXT_DOCUMENT_CHARACTERS) {
        return fail('blocked', 'PDF_LIMIT_EXCEEDED', 'PDF extracted text exceeds its configured limit.', true, input.byteLength, pdfDocument.numPages)
      }

      const textAnalysis = await analyzeText(pageText, textOptions)
      if (!textAnalysis.supported || !textAnalysis.analyzed || textAnalysis.status === 'failed') {
        return fail('blocked', 'ANALYSIS_FAILED', 'Extracted PDF text could not be analyzed.', true, input.byteLength, pdfDocument.numPages)
      }
      if (textAnalysis.status === 'blocked' || textAnalysis.detections.some((detection) => actionFor(detection, pdfPolicy) === 'block')) {
        return fail('blocked', 'POLICY_BLOCK', 'PDF text matches a non-overridable protection rule.', true, input.byteLength, pdfDocument.numPages, textAnalysis.detections)
      }
      allDetections.push(...textAnalysis.detections)
      coverage.push(...textAnalysis.coverage)
      for (const detection of textAnalysis.detections) locations.push({ page: pageNumber, category: detection.category, start: detection.start, end: detection.end })

      const viewportAtOne = page.getViewport({ scale: 1 })
      const requestedScale = Math.min(PDF_RENDER_SCALE, Math.sqrt(maximumPagePixels / (viewportAtOne.width * viewportAtOne.height)))
      if (!Number.isFinite(requestedScale) || requestedScale <= 0) return fail('blocked', 'PDF_LIMIT_EXCEEDED', 'PDF page dimensions are invalid.', true, input.byteLength, pdfDocument.numPages)
      const viewport = page.getViewport({ scale: requestedScale })
      const width = Math.ceil(viewport.width)
      const height = Math.ceil(viewport.height)
      const pixels = width * height
      totalPixels += pixels
      if (!width || !height || pixels > maximumPagePixels || totalPixels > maximumTotalPixels) {
        return fail('blocked', 'PDF_LIMIT_EXCEEDED', 'Rendered PDF page pixels exceed their configured limit.', true, input.byteLength, pdfDocument.numPages)
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
      if (!context) return fail('blocked', 'PDF_SANITIZATION_FAILED', 'A local page rendering surface is unavailable.', true, input.byteLength, pdfDocument.numPages)
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise
      const pagePng = await canvasToPng(canvas)
      const remainingTime = timeoutMs - (now() - startedAt)
      if (remainingTime <= 0) return fail('blocked', 'TIMEOUT', 'PDF processing exceeded its time budget.', true, input.byteLength, pdfDocument.numPages, allDetections)
      const ocr = await ocrAnalyzer(new Blob([new Uint8Array(pagePng)], { type: 'image/png' }), {
        tesseractRoot: options.pdf.tesseractRoot,
        minimumWordConfidence: options.pdf.minimumWordConfidence ?? 0.65,
        maximumBytes: maximumBytes,
        maximumPixels: maximumPagePixels,
        timeoutMs: remainingTime,
        textOptions
      })
      if (ocr.textAnalysis?.status === 'blocked' || ocr.detections.some((detection) => actionFor(detection, pdfPolicy) === 'block')) {
        return fail('blocked', 'POLICY_BLOCK', 'Visible PDF text matches a non-overridable protection rule.', true, input.byteLength, pdfDocument.numPages, [...allDetections, ...ocr.detections])
      }
      if (ocr.error || !ocr.supported || !ocr.analyzed || ocr.status !== 'analyzed') {
        const code = ocr.error?.code === 'TIMEOUT' ? 'TIMEOUT' : ocr.error?.code === 'LOW_CONFIDENCE' ? 'PDF_OCR_UNCERTAIN' : 'PDF_OCR_UNAVAILABLE'
        return fail('blocked', code, 'PDF page OCR did not complete with sufficient confidence.', true, input.byteLength, pdfDocument.numPages, [...allDetections, ...ocr.detections])
      }
      if (!ocr.textAnalysis || ocr.textAnalysis.status === 'failed' || !ocr.textAnalysis.analyzed) {
        return fail('blocked', 'ANALYSIS_FAILED', 'OCR text could not be analyzed.', true, input.byteLength, pdfDocument.numPages)
      }

      const mismatch = hasUnmappedExtractedDetections(textAnalysis.detections, ocr.detections)
      const extractedRegions = extractedDetectionBoxes(textAnalysis.detections, textSegments, viewport)
      const mappedExtractedRegions = extractedRegions && mapExtractedRegionsToOcr(extractedRegions, ocr.regions)
      if (mismatch || extractedRegions === undefined || mappedExtractedRegions === undefined) {
        return fail('blocked', 'PDF_LAYER_MISMATCH', 'Extracted PDF text and visible OCR regions do not agree.', true, input.byteLength, pdfDocument.numPages, [...allDetections, ...ocr.detections])
      }

      for (const region of ocr.regions) {
        locations.push({ page: pageNumber, category: region.detection.category, box: region.box })
      }
      allDetections.push(...ocr.detections)
      coverage.push(...ocr.textAnalysis.coverage)
      const redactionBoxes = [...ocr.regions.map((region) => region.box), ...mappedExtractedRegions]
      const redacted = redactPage(canvas, redactionBoxes)
      const verifiedPng = await canvasToPng(redacted)
      if (!await verifyOpaqueRedactions(new Uint8Array(verifiedPng), redactionBoxes, width, height)) {
        return fail('blocked', 'PDF_SANITIZATION_FAILED', 'Sanitized page pixel verification failed.', true, input.byteLength, pdfDocument.numPages)
      }
      const pngBytes = new Uint8Array(verifiedPng)
      pageRecords.push({ page: pageNumber, width, height, imageBytes: pngBytes })
      redacted.width = 0
      redacted.height = 0
      canvas.width = 0
      canvas.height = 0
      page.cleanup()
    }

    const wholeTextAnalysis = await analyzeText(currentText, textOptions)
    if (!wholeTextAnalysis.supported || !wholeTextAnalysis.analyzed || wholeTextAnalysis.status === 'failed') {
      return fail('blocked', 'ANALYSIS_FAILED', 'Combined PDF text could not be analyzed.', true, input.byteLength, pdfDocument.numPages)
    }
    if (wholeTextAnalysis.status === 'blocked' || wholeTextAnalysis.detections.some((detection) => actionFor(detection, pdfPolicy) === 'block')) {
      return fail('blocked', 'POLICY_BLOCK', 'Combined PDF text matches a non-overridable protection rule.', true, input.byteLength, pdfDocument.numPages, wholeTextAnalysis.detections)
    }
    allDetections.push(...wholeTextAnalysis.detections)
    coverage.push(...wholeTextAnalysis.coverage)

    const pdfLib = await import('pdf-lib')
    outputDocument = await pdfLib.PDFDocument.create({ updateMetadata: false })
    for (const record of pageRecords) {
      const page = outputDocument.addPage([record.width, record.height])
      const image = await outputDocument.embedPng(record.imageBytes)
      page.drawImage(image, { x: 0, y: 0, width: record.width, height: record.height })
    }
    clearMetadata(outputDocument)
    const sanitizedBytes = await outputDocument.save({ useObjectStreams: false, addDefaultPage: false, updateFieldAppearances: false })
    if (sanitizedBytes.byteLength === 0 || sanitizedBytes.byteLength > maximumBytes) {
      return fail('blocked', 'PDF_SANITIZATION_FAILED', 'Sanitized PDF exceeds its output limit.', true, input.byteLength, pdfDocument.numPages)
    }

    const verified = await verifyOutputPdf(pdfJs, sanitizedBytes, pdfDocument.numPages)
    if (!verified) return fail('blocked', 'PDF_SANITIZATION_FAILED', 'Independent output PDF verification failed.', true, input.byteLength, pdfDocument.numPages)
    assertWithinBudget(startedAt, timeoutMs)
    return {
      status: allDetections.length > 0 ? 'sanitized' : 'analyzed', supported: true, analyzed: true,
      blocked: false, transmittable: false, format: 'pdf', detections: deduplicateDetections(allDetections),
      locations, remainingDetections: [], coverage: deduplicateCoverage(coverage), inputBytes: input.byteLength,
      pageCount: pdfDocument.numPages, sanitizedBytes: new Uint8Array(sanitizedBytes)
    }
  } catch (error) {
    if (error instanceof DocumentBudgetError) return fail('blocked', 'TIMEOUT', 'PDF processing exceeded its time budget.', true, input.byteLength)
    if (isPasswordError(error)) return fail('blocked', 'PDF_ENCRYPTED', 'Encrypted PDFs are not supported.', true, input.byteLength)
    return fail('blocked', 'PDF_INVALID', 'PDF parsing or sanitization failed.', true, input.byteLength)
  } finally {
    if (timer) clearTimeout(timer)
    currentText = ''
    allDetections = []
    for (const record of pageRecords) record.imageBytes.fill(0)
    await pdfDocument?.cleanup().catch(() => undefined)
    await loadingTask?.destroy().catch(() => undefined)
  }
}

function hasUnmappedExtractedDetections(extracted: Detection[], ocr: Detection[]): boolean {
  const ocrCounts = countCategories(ocr)
  const extractedCounts = countCategories(extracted)
  for (const [category, count] of extractedCounts) if (count > (ocrCounts.get(category) ?? 0)) return true
  return false
}

function extractedDetectionBoxes(
  detections: Detection[],
  segments: TextSegment[],
  viewport: { convertToViewportPoint(x: number, y: number): number[] }
): Array<{ category: Detection['category']; box: { x: number; y: number; width: number; height: number } }> | undefined {
  const unique = [...detections].sort((left, right) => left.start - right.start || right.end - left.end)
    .filter((detection, index, all) => !all.some((other, otherIndex) => otherIndex < index && other.category === detection.category && other.start <= detection.start && other.end >= detection.end))
  const mapped = []
  for (const detection of unique) {
    const matchingSegments = segments.filter((segment) => detection.start < segment.end && detection.end > segment.start)
    if (!matchingSegments.length) return undefined
    const boxes: Array<{ x: number; y: number; width: number; height: number }> = []
    for (const segment of matchingSegments) {
      const points = [
        viewport.convertToViewportPoint(segment.x, segment.y),
        viewport.convertToViewportPoint(segment.x + segment.width, segment.y),
        viewport.convertToViewportPoint(segment.x, segment.y + segment.height),
        viewport.convertToViewportPoint(segment.x + segment.width, segment.y + segment.height)
      ]
      if (points.some((point) => point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]))) return undefined
      const left = Math.min(...points.map((point) => point[0] ?? 0))
      const top = Math.min(...points.map((point) => point[1] ?? 0))
      const right = Math.max(...points.map((point) => point[0] ?? 0))
      const bottom = Math.max(...points.map((point) => point[1] ?? 0))
      if (right <= left || bottom <= top) return undefined
      boxes.push({ x: left, y: top, width: right - left, height: bottom - top })
    }
    mapped.push({ category: detection.category, box: unionBoxes(boxes) })
  }
  return mapped
}

function unionBoxes(boxes: Array<{ x: number; y: number; width: number; height: number }>): { x: number; y: number; width: number; height: number } {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x, y, width: right - x, height: bottom - y }
}

function boxesOverlap(left: { x: number; y: number; width: number; height: number }, right: { x: number; y: number; width: number; height: number }): boolean {
  const intersection = Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x))
    * Math.max(0, Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y))
  const smallestArea = Math.min(left.width * left.height, right.width * right.height)
  return smallestArea > 0 && intersection / smallestArea >= 0.1
}

export function mapExtractedRegionsToOcr(
  extracted: Array<{ category: Detection['category']; box: { x: number; y: number; width: number; height: number } }>,
  observed: Array<{ detection: Detection; box: { x: number; y: number; width: number; height: number } }>
): Array<{ x: number; y: number; width: number; height: number }> | undefined {
  const used = new Set<number>()
  const mapped: Array<{ x: number; y: number; width: number; height: number }> = []
  for (const expected of extracted) {
    const candidate = observed.findIndex((region, index) => !used.has(index)
      && region.detection.category === expected.category
      && boxesOverlap(expected.box, region.box))
    if (candidate < 0) return undefined
    used.add(candidate)
    mapped.push(unionBoxes([expected.box, observed[candidate]!.box]))
  }
  return mapped
}

function countCategories(detections: Detection[]): Map<Detection['category'], number> {
  const byCategory = new Map<Detection['category'], Detection[]>()
  for (const detection of detections) byCategory.set(detection.category, [...(byCategory.get(detection.category) ?? []), detection])
  const counts = new Map<Detection['category'], number>()
  for (const [category, items] of byCategory) {
    const ordered = [...items].sort((left, right) => left.start - right.start || left.end - right.end)
    let count = 0
    let previousEnd = -1
    for (const detection of ordered) {
      if (detection.start >= previousEnd) count += 1
      previousEnd = Math.max(previousEnd, detection.end)
    }
    counts.set(category, count)
  }
  return counts
}

function redactPage(source: HTMLCanvasElement, boxes: Array<{ x: number; y: number; width: number; height: number }>): HTMLCanvasElement {
  const output = document.createElement('canvas')
  output.width = source.width
  output.height = source.height
  const context = output.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!context) throw new Error('CANVAS_UNAVAILABLE')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, output.width, output.height)
  context.drawImage(source, 0, 0)
  context.fillStyle = '#000'
  for (const box of boxes) {
    const x = Math.max(0, Math.floor(box.x - REDACTION_MARGIN_PX))
    const y = Math.max(0, Math.floor(box.y - REDACTION_MARGIN_PX))
    const right = Math.min(output.width, Math.ceil(box.x + box.width + REDACTION_MARGIN_PX))
    const bottom = Math.min(output.height, Math.ceil(box.y + box.height + REDACTION_MARGIN_PX))
    if (right <= x || bottom <= y) throw new Error('INVALID_OCR_BOX')
    context.fillRect(x, y, right - x, bottom - y)
  }
  return output
}

async function verifyOpaqueRedactions(png: Uint8Array, boxes: Array<{ x: number; y: number; width: number; height: number }>, width: number, height: number): Promise<boolean> {
  if (typeof createImageBitmap !== 'function') return false
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(png)], { type: 'image/png' }))
  try {
    if (bitmap.width !== width || bitmap.height !== height) return false
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!context) return false
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, width, height).data
    for (const box of boxes) {
      const x0 = Math.max(0, Math.floor(box.x - REDACTION_MARGIN_PX))
      const y0 = Math.max(0, Math.floor(box.y - REDACTION_MARGIN_PX))
      const x1 = Math.min(width, Math.ceil(box.x + box.width + REDACTION_MARGIN_PX))
      const y1 = Math.min(height, Math.ceil(box.y + box.height + REDACTION_MARGIN_PX))
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
        const offset = (y * width + x) * 4
        if (pixels[offset] !== 0 || pixels[offset + 1] !== 0 || pixels[offset + 2] !== 0 || pixels[offset + 3] !== 255) return false
      }
    }
    canvas.width = 0
    canvas.height = 0
    return true
  } finally { bitmap.close() }
}

async function verifyOutputPdf(pdfJs: PdfJsModule, bytes: Uint8Array, expectedPageCount: number): Promise<boolean> {
  const task = pdfJs.getDocument({ data: bytes.slice(), stopAtErrors: true, enableXfa: false, disableAutoFetch: true, disableStream: true, useSystemFonts: false, verbosity: pdfJs.VerbosityLevel.ERRORS })
  let documentProxy: PdfJsDocument | undefined
  try {
    documentProxy = await task.promise
    if (documentProxy.numPages !== expectedPageCount) return false
    const [attachments, actions, fields, openAction] = await Promise.all([
      documentProxy.getAttachments(), documentProxy.getJSActions(), documentProxy.getFieldObjects(), documentProxy.getOpenAction()
    ])
    if (attachments?.size || actions?.size || fields && Object.keys(fields).length > 0 || openAction) return false
    const permissions = await documentProxy.getPermissions()
    if (permissions !== null) return false
    const metadata = await documentProxy.getMetadata()
    const info = metadata.info as Record<string, unknown>
    if (typeof info.EncryptFilterName === 'string' && info.EncryptFilterName !== '') return false
    if (['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate'].some((key) => typeof info[key] === 'string' && info[key] !== '')) return false
    for (let pageNumber = 1; pageNumber <= documentProxy.numPages; pageNumber += 1) {
      const page = await documentProxy.getPage(pageNumber)
      if ((await page.getTextContent()).items.some((item) => 'str' in item && item.str.length > 0)) return false
      if ((await page.getAnnotations({ intent: 'display' })).length > 0) return false
      page.cleanup()
    }
    return true
  } finally {
    await documentProxy?.cleanup().catch(() => undefined)
    await task.destroy().catch(() => undefined)
  }
}

function clearMetadata(document: import('pdf-lib').PDFDocument): void {
  document.setTitle('')
  document.setAuthor('')
  document.setSubject('')
  document.setKeywords([])
  document.setCreator('')
  document.setProducer('')
}

function configureLocalWorker(pdfJs: PdfJsModule, workerSrc: string | undefined): boolean {
  if (typeof globalThis.location === 'undefined') return true
  if (!workerSrc) return false
  try {
    const source = new URL(workerSrc, globalThis.location.href)
    if (source.origin !== globalThis.location.origin || !['http:', 'https:'].includes(source.protocol)) return false
    pdfJs.GlobalWorkerOptions.workerSrc = source.href
    return true
  } catch { return false }
}

function hasCanvasRuntime(): boolean { return typeof document !== 'undefined' && typeof document.createElement === 'function' }
function hasPdfHeader(bytes: Uint8Array): boolean { return bytes.length >= 8 && new TextDecoder('ascii').decode(bytes.subarray(0, 5)) === '%PDF-' }
function now(): number { return globalThis.performance?.now() ?? Date.now() }
function assertWithinBudget(startedAt: number, timeoutMs: number): void { if (now() - startedAt > timeoutMs) throw new DocumentBudgetError() }
function isPasswordError(error: unknown): boolean { return Boolean(error && typeof error === 'object' && ('name' in error && String(error.name).toLowerCase().includes('password') || 'code' in error && String(error.code).toLowerCase().includes('password'))) }
function deduplicateDetections(detections: Detection[]): Detection[] {
  const unique = new Map<string, Detection>()
  for (const detection of detections) unique.set(`${detection.category}:${detection.start}:${detection.end}:${detection.subject}`, detection)
  return [...unique.values()]
}
function deduplicateCoverage(coverage: FileAnalysisResult['coverage']): FileAnalysisResult['coverage'] {
  const unique = new Map(coverage.map((entry) => [entry.category, entry]))
  return [...unique.values()]
}
function canvasToPng(canvas: HTMLCanvasElement): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? blob.arrayBuffer().then(resolve, reject) : reject(new Error('PNG_ENCODING_FAILED')), 'image/png'))
}

function fail(status: FileAnalysisResult['status'], code: NonNullable<FileAnalysisResult['error']>['code'], message: string, supported: boolean, inputBytes?: number, pageCount?: number, detections: Detection[] = []): FileAnalysisResult {
  return { status, supported, analyzed: false, blocked: true, transmittable: false, format: 'pdf', detections, locations: [], remainingDetections: [], coverage: [], ...(inputBytes === undefined ? {} : { inputBytes }), ...(pageCount === undefined ? {} : { pageCount }), error: { code, message } }
}

class DocumentBudgetError extends Error {}
