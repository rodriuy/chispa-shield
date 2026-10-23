import type { Detection, PrivacyContext, Subject } from '../types.js'
import { normalizeText } from '../normalize.js'

const historical = new Set([
  'artigas', 'san martin', 'san martín', 'belgrano', 'sarmiento', 'rivera', 'varela',
  'bolivar', 'bolívar', 'cleopatra', 'shakespeare', 'cervantes', 'gauss', 'newton',
  'darwin', 'einstein', 'roma', 'paris', 'parís', 'roma', 'grecia'
])

function addDetection(
  result: Detection[],
  normalized: ReturnType<typeof normalizeText>,
  category: Detection['category'],
  start: number,
  end: number,
  confidence: number,
  severity: Detection['severity'],
  subject: Subject,
  privacyContext: PrivacyContext,
  reason: string,
  isNameReference = false
): void {
  const range = normalized.toOriginalRange(start, end)
  if (range) result.push({ category, ...range, confidence, severity, source: 'heuristic', subject, privacyContext, ...(isNameReference ? { isNameReference } : {}), reasons: [reason] })
}

export function detectContextual(input: string, purpose: 'education' | 'general' = 'general'): Detection[] {
  const normalized = normalizeText(input)
  const text = normalized.text
  const result: Detection[] = []
  const schoolContext = /\b(estudiantes?|escuela|liceo|clase|grupo|maestra|docente|bolet[ií]n|calificaciones|notas|grado)\b/iu.test(text)
  const fictionalCue = /\b(supongamos|imaginemos|personaje ficticio|inventemos|caso hipot[eé]tico)\b/iu.test(text)
  const namedStudent = /\b(?:estudiante|ni[nñ]o|ni[nñ]a|alumno)\s+([\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+){0,2})/gu
  const namedTeacher = /\b(?:docente|maestra?|profesor(?:a)?)\s+([\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+){0,2})/gu
  const seenNames = new Set<string>()
  const namesByAlias = new Map<string, Set<string>>()
  const personNameRanges: Array<{ start: number; end: number }> = []

  for (const [regex, subject] of [[namedStudent, 'student'], [namedTeacher, 'teacher']] as const) {
    for (const match of text.matchAll(regex)) {
      const name = match[1] ?? ''
      const normalizedName = name.normalize('NFKC').toLocaleLowerCase('es-UY')
      if (!name) continue
      const start = (match.index ?? 0) + match[0].length - name.length
      const end = start + name.length
      const privacyContext: PrivacyContext = fictionalCue ? 'fictional' : 'real'
      addDetection(result, normalized, 'person_name', start, end, 0.76, subject === 'student' ? 'high' : 'medium', subject, privacyContext,
        subject === 'student' ? 'Nombre vinculado explícitamente a contexto estudiantil' : 'Nombre vinculado explícitamente a contexto docente')
      seenNames.add(`${start}:${end}`)
      registerName(normalizedName, start, end)
    }
  }

  if (schoolContext) {
    const contextualName = /\b([\p{Lu}][\p{L}'’-]+\s+[\p{Lu}][\p{L}'’-]+)\b/gu
    for (const match of text.matchAll(contextualName)) {
      const name = match[1] ?? ''
      const normalizedName = name.normalize('NFKC').toLocaleLowerCase('es-UY')
      const start = match.index ?? 0
      const end = start + match[0].length
      if (historical.has(normalizedName) || seenNames.has(`${start}:${end}`)) continue
      addDetection(result, normalized, 'person_name', start, end, 0.56, 'medium', 'unknown', fictionalCue ? 'fictional' : 'ambiguous',
        'Nombre propio en texto escolar; requiere evaluación contextual')
      registerName(normalizedName, start, end)
    }
  }

  for (const [alias, names] of namesByAlias) {
    if (alias.length < 2) continue
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    const references = new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, 'giu')
    for (const match of text.matchAll(references)) {
      const start = match.index ?? 0
      const end = start + match[0].length
      if (personNameRanges.some((range) => start >= range.start && end <= range.end)) continue
      const ambiguous = names.size > 1
      addDetection(result, normalized, ambiguous ? 'indirect_identifier' : 'person_name', start, end, 0.92,
        ambiguous ? 'critical' : 'high', ambiguous ? 'student' : 'unknown', fictionalCue ? 'fictional' : 'ambiguous',
        ambiguous ? 'Referencia de nombre ambigua entre personas con el mismo nombre' : 'Referencia posterior a un nombre identificado en el texto', !ambiguous)
    }
  }

  const gradeMatch = /\b(?:bolet[ií]n|calificaciones|registro de notas|notas de estudiantes?|promedio individual|evaluaci[oó]n individual)\b/iu.exec(text)
  if (gradeMatch) {
    const end = Math.min(text.length, gradeMatch.index + gradeMatch[0].length)
    addDetection(result, normalized, 'student_record', gradeMatch.index, end, 0.82, 'critical', 'student', fictionalCue ? 'fictional' : 'ambiguous',
      'Estructura asociada a registro académico individual')
  }

  const healthPattern = /\b(?:diagn[oó]stico(?:\s+de)?\s+[\p{L}-]+|medicaci[oó]n|tratamiento(?:\s+psicopedag[oó]gico)?|dislexia|tdah|ansiedad|depresi[oó]n|alergia|asma)\b/iu
  const healthMatch = healthPattern.exec(text)
  const individualizedHealth = /\b(?:tiene|presenta|recibe|toma|su diagn[oó]stico|estudiante|docente|ni[nñ]o|ni[nñ]a)\b/iu.test(text)
  if (healthMatch && (schoolContext || individualizedHealth)) {
    const subject: Subject = /\b(?:docente|maestra?|profesor(?:a)?)\b/iu.test(text) && !schoolContext ? 'teacher' : schoolContext ? 'student' : 'unknown'
    addDetection(result, normalized, 'health', healthMatch.index, healthMatch.index + healthMatch[0].length, 0.84, 'critical', subject,
      fictionalCue ? 'fictional' : 'ambiguous', 'Información de salud individual o en contexto escolar')
  }

  const family = /\b(?:su madre|su padre|madre de|padre de|vive con su|tutor(?:a)? legal|hermano(?:a)? de)\b/iu.exec(text)
  if (family && (schoolContext || /\b(?:estudiante|ni[nñ]o|ni[nñ]a|docente)\b/iu.test(text))) {
    addDetection(result, normalized, 'family_relation', family.index, family.index + family[0].length, 0.7, 'high', 'family',
      fictionalCue ? 'fictional' : 'ambiguous', 'Relación familiar vinculada a una persona en contexto educativo')
  }

  const indirect = /\b(?:escuela|liceo)\s+[\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+)?[\s\S]{0,45}\b(?:grupo|clase|grado)\s+[\p{L}\d-]+/iu.exec(text)
  if (indirect) {
    addDetection(result, normalized, 'indirect_identifier', indirect.index, indirect.index + indirect[0].length, 0.62, 'high', 'unknown',
      fictionalCue ? 'fictional' : 'ambiguous', 'La combinación de centro educativo y grupo puede identificar indirectamente')
  }

  if (purpose === 'education') return result
  return result

  function registerName(name: string, start: number, end: number): void {
    const firstName = name.split(/\s+/u)[0] ?? name
    for (const alias of new Set(name.split(/\s+/u).filter((part) => part.length >= 2 && !/^(?:de|del|la|las|los|y)$/u.test(part)))) {
      const names = namesByAlias.get(alias) ?? new Set<string>()
      names.add(name)
      namesByAlias.set(alias, names)
    }
    personNameRanges.push({ start, end })
  }
}
