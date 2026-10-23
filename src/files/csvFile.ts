import type { Detection } from '../types.js'
import { analyzeText } from '../index.js'
import { actionFor, createPolicy } from '../policy.js'
import { sanitize } from '../sanitize.js'
import type { FileAnalysisOptions, FileAnalysisResult, FileDetectionLocation } from './contracts.js'
import { MAX_CSV_CELL_CHARACTERS, MAX_CSV_COLUMNS, MAX_CSV_ROWS, MAX_DOCUMENT_BYTES } from './contracts.js'
import { decodeText, encodeText, failure } from './textFile.js'

type CsvRow = string[]
interface CsvValueRange { row: number; column: number; start: number; end: number }

const studentHeader = /(?:^|\b)(?:estudiante|student|nombre|apellido|legajo|matr[ií]cula)(?:\b|$)/iu
const studentNameHeader = /(?:^|\b)(?:estudiante|student|nombre|apellido)(?:\b|$)/iu
const teacherNameHeader = /(?:^|\b)(?:docente|maestr[oa]|profesor(?:a)?)(?:\b|$)/iu
const gradeHeader = /(?:^|\b)(?:nota|calificaci[oó]n|bolet[ií]n|puntaje|evaluaci[oó]n|promedio)(?:\b|$)/iu
const healthHeader = /(?:^|\b)(?:salud|m[eé]dic[oa]|diagn[oó]stic[oa]|psicopedag[oó]gic[oa]|tratamiento|discapacidad)(?:\b|$)/iu
const identifierHeader = /(?:^|\b)(?:id|identificador)(?:\b|$)/iu
const uruguayIdentityHeader = /(?:^|\b)(?:ci|c[eé]dula|documento)(?:\b|$)/iu
const configuredIdHeader = /(?:^|\b)(?:legajo|matr[ií]cula|n[uú]mero de estudiante)(?:\b|$)/iu
const MAX_CSV_ANALYZED_CELLS = 20_000
const MAX_CSV_PROCESSING_MS = 10_000

export async function analyzeCsvFile(input: Uint8Array, options: FileAnalysisOptions = {}): Promise<FileAnalysisResult> {
  if (!(input instanceof Uint8Array)) return failure('INVALID_INPUT', 'A byte array is required.', 'csv')
  if (options.maximumBytes !== undefined && (!Number.isSafeInteger(options.maximumBytes) || options.maximumBytes <= 0)) {
    return failure('INVALID_INPUT', 'The maximum byte limit must be positive.', 'csv')
  }
  if (options.timeoutMs !== undefined && (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)) {
    return failure('INVALID_INPUT', 'The processing time limit must be positive.', 'csv', input.byteLength)
  }
  const maxBytes = Math.min(options.maximumBytes ?? MAX_DOCUMENT_BYTES, MAX_DOCUMENT_BYTES)
  if (input.byteLength > maxBytes) return failure('FILE_TOO_LARGE', 'The CSV file exceeds the configured size limit.', 'csv', input.byteLength)
  const startedAt = now()
  const timeoutMs = Math.min(options.timeoutMs ?? MAX_CSV_PROCESSING_MS, MAX_CSV_PROCESSING_MS)
  const deadline = startedAt + timeoutMs

  let decoded: ReturnType<typeof decodeText>
  try {
    decoded = decodeText(input)
  } catch {
    return failure('ENCODING_UNSUPPORTED', 'The CSV encoding is unsupported or invalid.', 'csv', input.byteLength)
  }
  if (decoded.text.includes('\u0000')) return failure('UNSUPPORTED_CONTENT', 'The CSV file contains unsupported binary content.', 'csv', input.byteLength)

  let rows: CsvRow[]
  try {
    rows = parseCsv(decoded.text, deadline)
  } catch (error) {
    const code = error instanceof CsvLimitError ? 'FILE_TOO_LARGE' : error instanceof CsvTimeoutError ? 'TIMEOUT' : 'CSV_INVALID'
    const message = error instanceof CsvLimitError ? 'The CSV exceeds a structural limit.' : error instanceof CsvTimeoutError ? 'CSV parsing exceeded its processing budget.' : 'The CSV structure is invalid.'
    return failure(code, message, 'csv', input.byteLength)
  }
  const headers = rows[0]
  if (!headers || headers.length === 0 || headers.some((header) => header.trim().length === 0)) {
    return failure('CSV_INVALID', 'The CSV must contain non-empty column headers.', 'csv', input.byteLength)
  }
  const normalizedHeaders = headers.map(normalizeHeader)
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    return failure('CSV_INVALID', 'The CSV contains duplicate column headers.', 'csv', input.byteLength)
  }
  if (rows.some((row) => row.length !== headers.length)) {
    return failure('CSV_INVALID', 'CSV rows must have the same number of columns as the header.', 'csv', input.byteLength)
  }
  if (normalizedHeaders.some((header) => identifierHeader.test(header)) && rows.length > 1) {
    const column = normalizedHeaders.findIndex((header) => identifierHeader.test(header))
    const detection = structuralDetection('configured_id', 'unknown', 'ambiguous', ['Columna identificadora sin formato configurado verificable'])
    return blockedResult(input, [detection], [{ category: 'configured_id', row: 2, column: column + 1 }])
  }

  const policy = options.policy ?? createPolicy()
  if (rows.length * headers.length > MAX_CSV_ANALYZED_CELLS) {
    return failure('FILE_TOO_LARGE', 'The CSV contains too many cells to analyze safely.', 'csv', input.byteLength)
  }
  const detections: Detection[] = []
  const locations: FileDetectionLocation[] = []
  const cellResults = new Map<string, { detections: Detection[]; prompt: string; valueStart: number }>()
  const coverageByCategory = new Map<string, FileAnalysisResult['coverage'][number]>()
  const studentColumn = normalizedHeaders.findIndex((header) => studentHeader.test(header))
  const gradeColumn = normalizedHeaders.findIndex((header) => gradeHeader.test(header))
  if (studentColumn >= 0 && gradeColumn >= 0 && rows.length > 1) {
    const detection = structuralDetection('student_record', 'student', 'ambiguous', ['Columnas asociadas a estudiantes y calificaciones'])
    detections.push(detection)
    locations.push({ category: 'student_record', row: 2, column: gradeColumn + 1 })
    return blockedResult(input, detections, locations)
  }

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    if (now() - startedAt > timeoutMs) return failure('TIMEOUT', 'CSV analysis exceeded its processing budget.', 'csv', input.byteLength)
    const row = rows[rowIndex]
    if (!row) continue
    const contextParts: string[] = []
    const ranges: CsvValueRange[] = []
    for (let columnIndex = 0; columnIndex < headers.length; columnIndex += 1) {
      if (now() - startedAt > timeoutMs) return failure('TIMEOUT', 'CSV analysis exceeded its processing budget.', 'csv', input.byteLength)
      const header = headers[columnIndex] ?? ''
      const value = row[columnIndex] ?? ''
      const valuePrefix = nameContextPrefix(header)
      const part = `${valuePrefix}${value}`
      const start = contextParts.length === 0 ? 0 : contextParts.reduce((total, part) => total + part.length, 0) + contextParts.length * 2
      const valueStart = start + valuePrefix.length
      contextParts.push(part)
      ranges.push({ row: rowIndex + 1, column: columnIndex + 1, start: valueStart, end: valueStart + value.length })
    }
    const rowContext = contextParts.join('; ')
    const rowAnalysis = await analyzeText(rowContext, options)
    if (!rowAnalysis.analyzed || rowAnalysis.status !== 'analyzed') {
      return fromFailureAnalysis(rowAnalysis, input.byteLength)
    }
    for (const entry of rowAnalysis.coverage) coverageByCategory.set(entry.category, entry)
    const rowDetections: Array<{ category: Detection['category']; row: number; column: number; start: number; end: number }> = []
    for (const detection of rowAnalysis.detections) {
      const range = ranges.find((item) => {
        const prefixLength = nameContextPrefix(headers[item.column - 1] ?? '').length
        return detection.end > item.start && detection.end <= item.end && detection.start >= item.start - prefixLength
      })
      if (!range) {
        const structural = structuralDetection(detection.category, detection.subject, detection.privacyContext, ['La detección contextual cruza celdas o no puede mapearse con precisión'])
        return blockedResult(input, [...detections, structural], [...locations, { category: detection.category, row: rowIndex + 1 }])
      }
      const location = { row: range.row, column: range.column }
      detections.push(toCellDetection(detection, range))
      locations.push({ category: detection.category, ...location })
      rowDetections.push({ category: detection.category, ...location, start: Math.max(0, detection.start - range.start), end: detection.end - range.start })
      if (actionFor(detection, policy) === 'block') return blockedResult(input, detections, locations)
    }

    for (let columnIndex = 0; columnIndex < headers.length; columnIndex += 1) {
      if (now() - startedAt > timeoutMs) return failure('TIMEOUT', 'CSV analysis exceeded its processing budget.', 'csv', input.byteLength)
      const header = headers[columnIndex] ?? ''
      const value = row[columnIndex] ?? ''
      if (!value) continue
      const locationRow = rowIndex + 1
      const locationColumn = columnIndex + 1
      if (healthHeader.test(normalizeHeader(header))) {
        const detection = structuralDetection('health', 'student', 'ambiguous', ['Columna de información médica o psicopedagógica'])
        detections.push(detection)
        locations.push({ category: 'health', row: locationRow, column: locationColumn })
        return blockedResult(input, detections, locations)
      }
      if (identifierHeader.test(normalizeHeader(header)) && value) {
        const detection = structuralDetection('configured_id', 'unknown', 'ambiguous', ['Columna identificadora no reconocida de forma suficiente'])
        detections.push(detection)
        locations.push({ category: 'configured_id', row: locationRow, column: locationColumn })
        return blockedResult(input, detections, locations)
      }
      const valuePrefix = nameContextPrefix(header)
      const prompt = `${valuePrefix}${value}`
      const valueStart = valuePrefix.length
      const analysis = await analyzeText(prompt, options)
      if (!analysis.analyzed || analysis.status !== 'analyzed') return fromFailureAnalysis(analysis, input.byteLength)
      for (const entry of analysis.coverage) coverageByCategory.set(entry.category, entry)
      const localDetections: Detection[] = []
      for (const detection of analysis.detections) {
        const left = Math.max(detection.start, valueStart)
        const right = Math.min(detection.end, prompt.length)
        if (right <= left) continue
        const local = { ...detection, start: left - valueStart, end: right - valueStart }
        detections.push(local)
        locations.push({ category: local.category, row: locationRow, column: locationColumn, start: local.start, end: local.end })
        localDetections.push(local)
        if (actionFor(detection, policy) === 'block') return blockedResult(input, detections, locations)
      }
      const expectedRowDetections = rowDetections.filter((item) => item.column === locationColumn)
      if (expectedRowDetections.some((expected) => !localDetections.some((actual) => actual.category === expected.category && actual.start === expected.start && actual.end === expected.end))) {
        const structural = structuralDetection('person_name', 'student', 'ambiguous', ['La detección contextual de fila no coincide con una detección de celda'])
        return blockedResult(input, [...detections, structural], [...locations, { category: 'person_name', row: locationRow, column: locationColumn }])
      }
      if (uruguayIdentityHeader.test(normalizeHeader(header)) && !localDetections.some((item) => item.category === 'uruguay_id')) {
        const detection = structuralDetection('configured_id', 'unknown', 'ambiguous', ['Columna de documento sin coincidencia de formato verificable'])
        detections.push(detection)
        locations.push({ category: 'configured_id', row: locationRow, column: locationColumn })
        return blockedResult(input, detections, locations)
      }
      if (configuredIdHeader.test(normalizeHeader(header)) && !localDetections.some((item) => item.category === 'configured_id')) {
        const detection = structuralDetection('configured_id', 'student', 'ambiguous', ['Columna de identificador con valor no reconocido'])
        detections.push(detection)
        locations.push({ category: 'configured_id', row: locationRow, column: locationColumn })
        return blockedResult(input, detections, locations)
      }
      cellResults.set(cellKey(rowIndex, columnIndex), { detections: localDetections, prompt, valueStart })
    }
  }

  const coverage = [...coverageByCategory.values()]
  const base = analyzedResult(input, detections, locations, coverage)
  if (!options.sanitizationMode) return base

  let changed = false
  const outputRows = rows.map((row) => [...row])
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]
    const outputRow = outputRows[rowIndex]
    if (!row || !outputRow) continue
    for (let columnIndex = 0; columnIndex < headers.length; columnIndex += 1) {
      if (now() - startedAt > timeoutMs) return failure('TIMEOUT', 'CSV sanitization exceeded its processing budget.', 'csv', input.byteLength)
      const value = row[columnIndex] ?? ''
      if (!value) continue
      const item = cellResults.get(cellKey(rowIndex, columnIndex))
      if (!item?.detections.length) continue
      const sanitized = await sanitize(item.prompt, item.detections, policy, {
        ...options,
        mode: options.sanitizationMode,
        pseudonyms: options.pseudonyms
      })
      if (sanitized.status !== 'sanitized' || sanitized.text === undefined) {
        return { ...base, status: sanitized.status === 'blocked' ? 'blocked' : 'failed', blocked: true, error: { code: sanitized.status === 'blocked' ? 'POLICY_BLOCK' : 'ANALYSIS_FAILED', message: 'The CSV could not be sanitized safely.' } }
      }
      const prefix = nameContextPrefix(headers[columnIndex] ?? '')
      const cleanedValue = sanitized.text.startsWith(prefix)
        ? sanitized.text.slice(prefix.length)
        : sanitized.text
      if (cleanedValue !== value) {
        changed = true
        outputRow[columnIndex] = cleanedValue
      }
    }
  }

  if (!changed) return { ...base, sanitizedBytes: input.slice() }
  const serialized = serializeCsv(outputRows)
  if (serialized.length > MAX_CSV_CELL_CHARACTERS * MAX_CSV_ROWS) return failure('FILE_TOO_LARGE', 'The sanitized CSV exceeds the processing limit.', 'csv', input.byteLength)
  const candidateText = serialized
  const verificationRows = parseCsv(candidateText)
  if (verificationRows.length !== rows.length || verificationRows.some((row) => row.length !== headers.length)) {
    return { ...base, status: 'failed', blocked: true, error: { code: 'CSV_INVALID', message: 'The sanitized CSV structure could not be verified.' } }
  }
  for (let rowIndex = 1; rowIndex < verificationRows.length; rowIndex += 1) {
    if (now() - startedAt > timeoutMs) return failure('TIMEOUT', 'CSV verification exceeded its processing budget.', 'csv', input.byteLength)
    const row = verificationRows[rowIndex]
    if (!row) continue
    const contextParts: string[] = []
    const ranges: CsvValueRange[] = []
    const syntheticPrefixRanges: CsvValueRange[] = []
    for (let columnIndex = 0; columnIndex < headers.length; columnIndex += 1) {
      const header = headers[columnIndex] ?? ''
      const value = row[columnIndex] ?? ''
      const prefix = nameContextPrefix(header)
      const start = contextParts.length === 0 ? 0 : contextParts.reduce((total, part) => total + part.length, 0) + contextParts.length * 2
      contextParts.push(`${prefix}${value}`)
      syntheticPrefixRanges.push({ row: rowIndex + 1, column: columnIndex + 1, start, end: start + prefix.length })
      ranges.push({ row: rowIndex + 1, column: columnIndex + 1, start: start + prefix.length, end: start + prefix.length + value.length })
    }
    const verification = await analyzeText(contextParts.join('; '), options)
    const remainingDetections = verification.detections.filter((detection) => {
      if (syntheticPrefixRanges.some((range) => detection.start >= range.start && detection.end <= range.end)) return false
      const range = ranges.find((item) => detection.start < item.end && detection.end > item.start)
      if (!range) return actionFor(detection, policy) !== 'allow'
      const value = row[range.column - 1] ?? ''
      const header = headers[range.column - 1] ?? ''
      return !isGeneratedPseudonymDetection(detection, value, header, range)
        && actionFor(detection, policy) !== 'allow'
    })
    if (verification.status !== 'analyzed' || remainingDetections.length > 0) {
      return { ...base, status: 'blocked', blocked: true, remainingDetections, error: { code: 'POLICY_BLOCK', message: 'Sensitive content remains after CSV sanitization.' } }
    }
  }
  const sanitizedBytes = encodeText(candidateText, decoded.encoding, decoded.bom)
  return { ...base, status: 'sanitized', blocked: false, sanitizedBytes, remainingDetections: [] }
}

export function parseCsv(text: string, deadline = Number.POSITIVE_INFINITY): CsvRow[] {
  const rows: CsvRow[] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let afterQuote = false
  let atCellStart = true

  const appendCell = () => {
    if (cell.length > MAX_CSV_CELL_CHARACTERS) throw new CsvLimitError()
    row.push(cell)
    if (row.length > MAX_CSV_COLUMNS) throw new CsvLimitError()
    cell = ''
    atCellStart = true
    afterQuote = false
  }
  const appendRow = () => {
    appendCell()
    rows.push(row)
    if (rows.length > MAX_CSV_ROWS) throw new CsvLimitError()
    row = []
  }

  for (let index = 0; index < text.length; index += 1) {
    if (index % 4096 === 0 && now() > deadline) throw new CsvTimeoutError()
    const character = text[index] ?? ''
    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          inQuotes = false
          afterQuote = true
        }
      } else cell += character
      if (cell.length > MAX_CSV_CELL_CHARACTERS) throw new CsvLimitError()
      continue
    }

    if (afterQuote && character !== ',' && character !== '\r' && character !== '\n') throw new CsvParseError()
    if (character === '"') {
      if (!atCellStart || afterQuote) throw new CsvParseError()
      inQuotes = true
      atCellStart = false
    } else if (character === ',') appendCell()
    else if (character === '\r' || character === '\n') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      appendRow()
    } else {
      cell += character
      atCellStart = false
      if (cell.length > MAX_CSV_CELL_CHARACTERS) throw new CsvLimitError()
    }
  }

  if (inQuotes) throw new CsvParseError()
  if (cell.length > 0 || row.length > 0 || afterQuote || text.endsWith(',')) appendRow()
  if (rows.length === 0) throw new CsvParseError()
  return rows
}

export function serializeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

class CsvParseError extends Error {}
class CsvLimitError extends Error {}
class CsvTimeoutError extends Error {}

function escapeCsvCell(value: string): string {
  return /[",\r\n]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

function normalizeHeader(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('es')
}

function nameContextPrefix(header: string): string {
  const normalized = normalizeHeader(header)
  if (studentNameHeader.test(normalized)) return 'La estudiante '
  if (teacherNameHeader.test(normalized)) return 'La docente '
  return `${header}: `
}

function isGeneratedPseudonymDetection(detection: Detection, value: string, header: string, range: CsvValueRange): boolean {
  if (detection.category !== 'person_name' || detection.start !== range.start || detection.end > range.end) return false
  const normalized = normalizeHeader(header)
  const isStudent = studentNameHeader.test(normalized) && /^Estudiante \d+$/u.test(value)
  const isTeacher = teacherNameHeader.test(normalized) && /^Docente \d+$/u.test(value)
  if (!isStudent && !isTeacher) return false
  const markerName = isStudent ? 'Estudiante' : 'Docente'
  return detection.end <= range.start + markerName.length
}

function cellKey(row: number, column: number): string { return `${row}:${column}` }

function toCellDetection(detection: Detection, range?: CsvValueRange): Detection {
  if (!range) return detection
  const start = Math.max(range.start, detection.start)
  const end = Math.min(range.end, detection.end)
  return { ...detection, start: Math.max(0, start - range.start), end: Math.max(0, end - range.start) }
}

function structuralDetection(category: Detection['category'], subject: Detection['subject'], privacyContext: Detection['privacyContext'], reasons: string[]): Detection {
  return { category, start: 0, end: 1, confidence: 1, severity: category === 'health' || category === 'student_record' ? 'critical' : 'high', source: 'heuristic', subject, privacyContext, reasons }
}

function blockedResult(input: Uint8Array | number, detections: Detection[], locations: FileDetectionLocation[]): FileAnalysisResult {
  const inputBytes = typeof input === 'number' ? input : input.byteLength
  return {
    status: 'blocked', supported: true, analyzed: true, blocked: true, transmittable: false, format: 'csv',
    detections, locations, remainingDetections: [], coverage: [], inputBytes,
    error: { code: 'POLICY_BLOCK', message: 'Policy requires blocking this document.' }
  }
}

function analyzedResult(input: Uint8Array, detections: Detection[], locations: FileDetectionLocation[], coverage: FileAnalysisResult['coverage']): FileAnalysisResult {
  return {
    status: 'analyzed', supported: true, analyzed: true, blocked: false, transmittable: false, format: 'csv',
    detections, locations, remainingDetections: [], coverage, inputBytes: input.byteLength
  }
}

function fromFailureAnalysis(analysis: Awaited<ReturnType<typeof analyzeText>>, inputBytes: number): FileAnalysisResult {
  if (analysis.status === 'blocked') return blockedResult(inputBytes, analysis.detections, [])
  const code = analysis.error?.code === 'TIMEOUT' ? 'TIMEOUT' : analysis.error?.code === 'UNSUPPORTED_CONTENT' ? 'UNSUPPORTED_CONTENT' : 'ANALYSIS_FAILED'
  return failure(code, 'The CSV could not be analyzed safely.', 'csv', inputBytes)
}

function now(): number { return globalThis.performance?.now() ?? Date.now() }
