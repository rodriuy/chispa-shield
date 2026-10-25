import type { Detection, Subject } from '../types.js'
import { normalizeText } from '../normalize.js'

type Match = { category: Detection['category']; start: number; end: number; confidence: number; severity: Detection['severity']; subject: Subject; reason: string }

function matchesFor(text: string): Match[] {
  const found: Match[] = []
  const add = (regex: RegExp, category: Match['category'], confidence: number, severity: Match['severity'], reason: string, subject: Subject = 'unknown') => {
    for (const match of text.matchAll(regex)) {
      const start = match.index ?? 0
      found.push({ category, start, end: start + match[0].length, confidence, severity, subject, reason })
    }
  }
  const ci = /\b(?:CI|c[eé]dula|documento)\s*(?:de identidad\s*)?(?:es\s*)?(?:n(?:ro|úm(?:ero)?)?\.?\s*)?[:#-]?\s*(\d(?:[.\s]?\d){0,6}\s*-?\s*\d)\b/giu
  for (const match of text.matchAll(ci)) {
    const value = match[1] ?? ''
    const digits = value.replace(/\D/gu, '')
    const body = digits.slice(0, -1)
    const check = Number(digits.at(-1))
    const start = (match.index ?? 0) + match[0].lastIndexOf(value)
    if (body.length < 1 || body.length > 7) continue
    if (validUruguayCheckDigit(body, check)) found.push({ category: 'uruguay_id', start, end: start + value.length, confidence: 0.98, severity: 'critical', subject: 'unknown', reason: 'Dígito de control coincide con algoritmo documentado; no acredita existencia del documento' })
  }
  const bareCi = /(?<!\d)(\d(?:[.\s]?\d){6})\s*-?\s*(\d)(?!\d)/gu
  for (const match of text.matchAll(bareCi)) {
    const body = (match[1] ?? '').replace(/\D/gu, '')
    const check = Number(match[2])
    const start = match.index ?? 0
    if (validUruguayCheckDigit(body, check)) found.push({ category: 'uruguay_id', start, end: start + match[0].length, confidence: 0.82, severity: 'critical', subject: 'unknown', reason: 'Secuencia de ocho dígitos con checksum compatible; puede coincidir por azar y no acredita existencia' })
  }
  add(/(?<![\w.+-])(?:\+598[\s().-]*9\d[\s().-]*\d{3}[\s.-]?\d{3}|0?9\d[\s.-]?\d{3}[\s.-]?\d{3}|[24]\d{3}[\s.-]?\d{4}|\+?\d{1,3}[\s().-]+\d{2,4}[\s().-]+\d{3,4}[\s.-]?\d{3,4})(?!\w)/gu, 'phone', 0.78, 'high', 'Secuencia con formato telefónico')
  add(/[\p{L}\p{N}._%+-]+\s*(?:@|\barroba\b)\s*[\p{L}\p{N}.-]+\s*(?:\.|\bpunto\b)\s*[a-z]{2,}/giu, 'email', 0.9, 'high', 'Formato de correo electrónico')
  add(/\b(?:legajo|matr[ií]cula|n[uú]mero de estudiante|nro\.? estudiante)\s*(?:nro?\.?|#|:)?\s*[\p{L}\d-]{2,20}\b/giu, 'configured_id', 0.84, 'high', 'Identificador personal etiquetado')
  add(/\b(?:calle|avenida|av\.?|pasaje|ruta)\s+[\p{L}0-9.'’-]+(?:\s+[\p{L}0-9.'’-]+){0,3}\s*(?:n(?:ro)?\.?\s*)?\d{1,5}\b/giu, 'address', 0.72, 'medium', 'Formato reconocible de dirección')
  const dateContext = /(?:naci[oó]|cumplea[nñ]os|fecha de nacimiento|nacimiento)/iu
  const dateRegex = /\b(?:0?[1-9]|[12]\d|3[01])[/-](?:0?[1-9]|1[0-2])[/-](?:19|20)\d{2}\b|\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b/gu
  for (const match of text.matchAll(dateRegex)) {
    const start = match.index ?? 0
    const previousBoundary = Math.max(text.lastIndexOf('.', start), text.lastIndexOf(';', start), text.lastIndexOf('\n', start), text.lastIndexOf('!', start), text.lastIndexOf('?', start))
    const precedingClause = text.slice(Math.max(previousBoundary + 1, start - 100), start)
    if (dateContext.test(precedingClause)) found.push({ category: 'birth_date', start, end: start + match[0].length, confidence: 0.86, severity: 'high', subject: 'unknown', reason: 'Fecha precedida por contexto explícito de nacimiento' })
  }
  const writtenDate = /\b(?:0?[1-9]|[12]\d|3[01])\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\s+de\s+(?:19|20)\d{2}\b/giu
  for (const match of text.matchAll(writtenDate)) {
    const start = match.index ?? 0
    const boundary = Math.max(text.lastIndexOf('.', start), text.lastIndexOf(';', start), text.lastIndexOf('\n', start), text.lastIndexOf('!', start), text.lastIndexOf('?', start))
    const precedingClause = text.slice(Math.max(boundary + 1, start - 100), start)
    if (dateContext.test(precedingClause)) found.push({ category: 'birth_date', start, end: start + match[0].length, confidence: 0.86, severity: 'high', subject: 'unknown', reason: 'Fecha escrita precedida por contexto explícito de nacimiento' })
  }
  const phoneMatches = found.filter((item) => item.category === 'phone')
  const withoutPhoneOverlaps = found.filter((item) => {
    if (item.category === 'phone') return true
    if (item.category === 'uruguay_id' && item.reason.startsWith('Secuencia de ocho dígitos')) {
      return !phoneMatches.some((phone) => item.start < phone.end && phone.start < item.end)
    }
    return true
  })
  const ordered = [...withoutPhoneOverlaps].sort((a, b) => (b.end - b.start) - (a.end - a.start) || b.confidence - a.confidence)
  const deduplicated: Match[] = []
  for (const item of ordered) {
    if (deduplicated.some((other) => other.category === item.category && item.start >= other.start && item.end <= other.end)) continue
    deduplicated.push(item)
  }
  return deduplicated
}

function isSafeConfiguredPattern(pattern: string): boolean {
  if (pattern.length === 0 || pattern.length > 128) return false
  if (/[()*+?|]/u.test(pattern)) return false
  const quantifiers = [...pattern.matchAll(/\{(\d+)(?:,(\d+))?\}/gu)]
  if (quantifiers.length > 1) return false
  for (const match of quantifiers) {
    const minimum = Number(match[1])
    const maximum = Number(match[2] ?? match[1])
    if (minimum > maximum || maximum > 64) return false
  }
  const withoutQuantifier = pattern.replace(/\{\d+(?:,\d+)?\}/gu, '')
  return /^(?:\\[dws]|\[[A-Za-z0-9_.-]+\]|[A-Za-z0-9 _-]|\^|\$)*$/u.test(withoutQuantifier)
}

/**
 * Algoritmo de control publicado por Facultad de Ingeniería, Udelar: pesos 2,9,8,7,6,3,4
 * alineados a la derecha y complemento módulo 10. Para cuerpos cortos se usan los pesos
 * finales correspondientes. Es una comprobación de formato, no una validación de identidad.
 */
export function validUruguayCheckDigit(body: string, checkDigit: number): boolean {
  if (!/^\d{1,7}$/u.test(body) || !Number.isInteger(checkDigit) || checkDigit < 0 || checkDigit > 9) return false
  const weights = [2, 9, 8, 7, 6, 3, 4].slice(-body.length)
  const sum = [...body].reduce((total, digit, index) => total + Number(digit) * (weights[index] ?? 0), 0)
  return (10 - (sum % 10)) % 10 === checkDigit
}

export function detectIdentifiers(input: string, identifiers: Array<{ name: string; pattern: string; flags?: string }> = []): Detection[] {
  if (!Array.isArray(identifiers) || identifiers.length > 32) throw new Error('INVALID_IDENTIFIER_PATTERN')
  const normalized = normalizeText(input)
  const found = matchesFor(normalized.text)
  for (const item of identifiers) {
    try {
      if (!item || typeof item.name !== 'string' || !isSafeConfiguredPattern(item.pattern) || !/^[iu]*$/u.test(item.flags ?? '')) {
        throw new Error('INVALID_IDENTIFIER_PATTERN')
      }
      const regexFlags = [...new Set(`${item.flags ?? ''}gu`)].join('')
      const regex = new RegExp(item.pattern, regexFlags)
      for (const match of normalized.text.matchAll(regex)) {
        if (!match[0]) throw new Error('EMPTY_IDENTIFIER_MATCH')
        const start = match.index ?? 0
        found.push({ category: 'configured_id', start, end: start + match[0].length, confidence: 0.9, severity: 'high', subject: 'unknown', reason: 'Coincidencia con un patrón de identificador configurado' })
      }
    } catch {
      throw new Error('INVALID_IDENTIFIER_PATTERN')
    }
  }
  return found.flatMap((item) => {
    const range = normalized.toOriginalRange(item.start, item.end)
    return range ? [{ category: item.category, ...range, confidence: item.confidence, severity: item.severity, source: 'deterministic' as const, subject: item.subject, privacyContext: 'ambiguous' as const, reasons: [item.reason] }] : []
  }).sort((a, b) => a.start - b.start || b.end - a.end)
}
