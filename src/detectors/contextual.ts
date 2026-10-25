import type { Detection, PrivacyContext, Subject } from '../types.js'
import { normalizeText } from '../normalize.js'

type Span = { start: number; end: number }
type PersonSpan = Span & { name: string; subject: Subject }

const historical = new Set([
  'artigas', 'san martin', 'san martín', 'belgrano', 'sarmiento', 'rivera', 'varela', 'bolivar', 'bolívar',
  'cleopatra', 'shakespeare', 'cervantes', 'gauss', 'newton', 'darwin', 'einstein', 'roma', 'paris', 'parís',
  'grecia', 'quirola', 'horacio quiroga', 'juana de ibarbourou', 'jose artigas', 'josé artigas'
])
const sentenceBoundary = /[!?;\n]+|(?<!\d)\.(?=\s|$)/gu
const schoolContext = /\b(?:estudiantes?|escuelas?|liceos?|clase|grupo|maestra?|docentes?|bolet[ií]n|calificaciones|notas|grado|turno|planificaci[oó]n|aula)\b/iu
const fictionalCue = /\b(?:supongamos|imaginemos|personaje ficticio|inventemos|caso hipot[eé]tico|historia ficticia|ejemplo sint[eé]tico)\b/iu
const healthNameCue = /\b(?:diagn[oó]stic\w*|medicaci[oó]n|medicamento|inhalador|tratamiento|dislexia|tdah|ansiedad|depresi[oó]n|alergia|intolerancia|asma|epilepsia|diabetes|convulsi[oó]n|autismo|hipoacusia|visi[oó]n|discapacidad|lesi[oó]n|intolerancia|trastorno|apoyo psicopedag[oó]gico|adecuaci[oó]n|adaptaci[oó]n|dificultades? (?:espec[ií]ficas? )?de aprendizaje|fatiga cr[oó]nica|intolerancia|tiempo adicional|ejercicios de pronunciaci[oó]n)\b/iu
const roleName = /\b(estudiante|ni[nñ]o|ni[nñ]a|alumno|docente|maestra?|profesor(?:a)?|profe)\s+(?:llamad[oa]\s+|de nombre\s+)?([\p{Lu}][\p{L}'’-]+(?:\s+(?:de\s+)?[\p{Lu}][\p{L}'’-]+){0,2})/gu
const fullName = /(?<![\p{L}\p{N}_])([\p{Lu}][\p{L}'’-]+\s+(?:de\s+)?[\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+)?)(?![\p{L}\p{N}_])/gu
const explicitAlias = /\b(?:se llama|apodad[oa]|le dicen|conocid[oa] como|alias)\s+["'“]?([\p{Lu}][\p{L}'’-]{1,24})["'”]?/gu
const personAction = /(?<![\p{L}\p{N}_])(?:lleg[oó]|present[oó]|obtuvo|alcanz[oó]|logr[oó]|falt[oó]|entreg[oó]|retir[oó]|elig[ií][oó]|escribi[oó]|dijo|avis[oó]|qued[oó]|prepar[oó]|solicit[oó]|necesita|necesit[oó]|requiere|vive|recibe|usa|toma|tuvo|tiene|est[aá]|es|presenta|acompa[nñ]a|participa|coordina|conversa|consulta|pidi[oó]|devolv[ií]|llam[oó]|trajo|explic[oó]|cuida|trabaja|llev[oó]|se sac[oó]|le fue|le cuesta|le resulta|se angustia|se sobrecarga|se fatiga|altern[aó]|exoner[oó]|aprob[oó]|reprob[oó]|promocion[oó]|retir[oó]|vendi[oó]|autoriz[oó]|inform[oó]|recomienda|corresponde|sigu(?:e|i[oó])|escuch(?:a|ar|o|ó)|toca|pertenec(?:e|i[oó])|reserv(?:a|aron)|revis(?:a|amos|ar)|convers(?:a|ar)|solicitad[oa]|escrit[oa]\s+por|deja|dej[oó]|mensaje\s+para|pusieron|corresponden|consume|consumir|precisa|se\s+marea|pasa)(?![\p{L}\p{N}_])/iu
const personReference = /(?<![\p{L}\p{N}_])(?:estudiante|ni[nñ]o|ni[nñ]a|alumno|docente|maestra?|profesor(?:a)?|persona|familia|referente|herman[oa]|madre|padre|abuela|abuelo|t[ií]a|t[ií]o|prima|primo|tutor(?:a)?|nombre|apodo|protagonista)(?![\p{L}\p{N}_])/iu
const topicOnly = /\b(?:sobre|acerca de|obra de|cuento de|poema de|novela de|personaje de|figura de|autor(?:a)?|escritor(?:a)?)\s*$/iu
const placeCue = /\b(?:ciudad|departamento|r[ií]o|barrio|localidad|capital|pa[ií]s|mapa|regi[oó]n)\b/iu
const historyCue = /\b(?:historia|literatura|cuento|novela|poema|biograf[ií]a|personaje hist[oó]rico|planificaci[oó]n)\b/iu
const nonNameOpeners = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'hoy', 'ayer', 'mañana', 'después', 'luego', 'entonces', 'cuando', 'para', 'en', 'contexto', 'listado', 'actividad', 'diagnóstico', 'diagnostico'])
const personArtifact = /(?<![\p{L}\p{N}_])(?:carpeta|cuaderno|informe|ficha|registro|plan|solicitud|reuni[oó]n|dibujo|equipo|control|devoluci[oó]n|evaluaci[oó]n|bolet[ií]n|acta|rúbrica|r[uú]brica|alergia|tratamiento|mensaje|material)(?:\s+(?:individual|solicitado|escrita))?\s+(?:de|para|con|por)\s*$/iu
const nonPersonNameTerms = new Set(['lab', 'laboratorio', 'instituto', 'universidad', 'fundación', 'editorial', 'proyecto', 'empresa'])
const documentHeadingTerms = /\b(?:informe|escolar|fictici[oa]|unidad|material|documento|identificador|muestra|demostraci[oó]n)\b/iu
const gradeContextCue = /(?<![\p{L}\p{N}_])(?:bolet[ií]n|calificaci[oó]n|asistencia|promedio|puntaje|nota|resultado|planilla|desempe[nñ]o|evaluaci[oó]n|control|acta|prueba|r[uú]brica|registro|devoluci[oó]n|promoci[oó]n|ciencias?|matem[aá]tica|lengua|lectura|escritura|idioma)(?![\p{L}\p{N}_])/iu
const gradeContextValue = /(?<![\p{L}\p{N}_])(?:\d{1,3}(?:[,.]\d{1,2})?(?:\s*(?:\/|sobre)\s*\d{1,3})?%?|insuficiente|pendiente|(?:inicial|bajo|medio|avanzado)|nivel (?:inicial|bajo|medio|avanzado))(?![\p{L}\p{N}_])/iu

function addDetection(
  result: Detection[], normalized: ReturnType<typeof normalizeText>, category: Detection['category'], start: number, end: number,
  confidence: number, severity: Detection['severity'], subject: Subject, privacyContext: PrivacyContext, reason: string, isNameReference = false
): void {
  const range = normalized.toOriginalRange(start, end)
  if (range) result.push({ category, ...range, confidence, severity, source: 'heuristic', subject, privacyContext, ...(isNameReference ? { isNameReference: true } : {}), reasons: [reason] })
}

function sentenceRange(text: string, index: number): Span {
  const boundaries = matches(sentenceBoundary, text).map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length }))
  const previous = boundaries.filter((boundary) => boundary.end <= index).at(-1)
  const next = boundaries.find((boundary) => boundary.start >= index)
  return { start: previous?.end ?? 0, end: next?.start ?? text.length }
}

function clauses(text: string): Span[] {
  const result: Span[] = []
  let start = 0
  for (const boundary of matches(sentenceBoundary, text)) {
    const end = boundary.index ?? start
    if (end > start) result.push({ start, end })
    start = end + boundary[0].length
  }
  if (start < text.length) result.push({ start, end: text.length })
  return result
}

function matches(regex: RegExp, text: string): RegExpExecArray[] {
  const global = new RegExp(regex.source, [...new Set(`${regex.flags}g`)].join(''))
  return [...text.matchAll(global)] as RegExpExecArray[]
}

function near(text: string, range: Span, pattern: RegExp, distance = 72): boolean {
  const start = Math.max(0, range.start - distance)
  const end = Math.min(text.length, range.end + distance)
  const clause = sentenceRange(text, range.start)
  return pattern.test(text.slice(Math.max(start, clause.start), Math.min(end, clause.end)))
}

function isTopicName(text: string, start: number, end: number, name: string): boolean {
  const clause = sentenceRange(text, start)
  const before = text.slice(Math.max(clause.start, start - 28), start)
  const after = text.slice(end, Math.min(clause.end, end + 70))
  if (!topicOnly.test(before)) return false
  return historyCue.test(after) || placeCue.test(after) || historical.has(name.normalize('NFKC').toLocaleLowerCase('es-UY'))
}

function hasNameContext(text: string, range: Span): boolean {
  if (near(text, range, personReference, 58) || near(text, range, personAction, 42)) return true
  const clause = sentenceRange(text, range.start)
  const before = text.slice(Math.max(clause.start, range.start - 45), range.start)
  const wholeClause = text.slice(clause.start, clause.end)
  if (personArtifact.test(before) || (gradeContextCue.test(wholeClause) && gradeContextValue.test(wholeClause))) return true
  if (healthNameCue.test(wholeClause) && /\b(?:de|para|a)\s*$/iu.test(before)) return true
  const separator = text.lastIndexOf(';', range.start)
  if (separator < 0 || range.start - separator > 90) return false
  const priorBoundary = Math.max(text.lastIndexOf(';', separator - 1), text.lastIndexOf('.', separator - 1), text.lastIndexOf('!', separator - 1), text.lastIndexOf('?', separator - 1), text.lastIndexOf('\n', separator - 1))
  const structuredContext = text.slice(priorBoundary + 1, separator)
  return /(?<![\p{L}\p{N}_])(?:estudiantes?|alumn[oa]s?|docentes?|maestras?|profesores?|listado de estudiantes?)(?![\p{L}\p{N}_])/iu.test(structuredContext)
}

function isInstitutionName(text: string, start: number): boolean {
  const clause = sentenceRange(text, start)
  const before = text.slice(Math.max(clause.start, start - 36), start)
  return /(?<![\p{L}\p{N}_])(?:escuela|liceo|colegio|instituto|centro educativo|anexo|barrio|paraje|pueblo|ciudad|localidad|departamento|sale de|viene de|desde)\s+$/iu.test(before)
}

function isDocumentHeading(name: string): boolean {
  return name === name.toLocaleUpperCase('es-UY') && documentHeadingTerms.test(name)
}

function contextualSubject(text: string, range: Span, _school: boolean): Subject {
  const before = text.slice(Math.max(0, range.start - 35), range.start)
  if (/\b(?:docente|maestra?|profesor(?:a)?|profe)\b/iu.test(before)) return 'teacher'
  if (/\b(?:estudiante|ni[nñ]o|ni[nñ]a|alumno)\b/iu.test(before)) return 'student'
  return 'unknown'
}

function occurrences(regex: RegExp, text: string): Span[] {
  return matches(regex, text).map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length }))
}

export function detectContextual(input: string, _purpose: 'education' | 'general' = 'general'): Detection[] {
  const normalized = normalizeText(input)
  const text = normalized.text
  const result: Detection[] = []
  const fictional = fictionalCue.test(text)
  const privacyContext: PrivacyContext = fictional ? 'fictional' : 'ambiguous'
  const people: PersonSpan[] = []
  const normalizedNameSpans: Span[] = []

  const registerPerson = (start: number, end: number, name: string, subject: Subject, explicit: boolean) => {
    if (people.some((item) => item.start === start && item.end === end)) return
    if (!explicit && isInstitutionName(text, start)) return
    const normalizedName = name.normalize('NFKC').toLocaleLowerCase('es-UY')
    if (/^(?:estudiante|docente|maestra?|profesor(?:a)?|profe|alumn[oa])$/u.test(normalizedName)) return
    if (!explicit && (normalizedName.split(/\s+/u).some((token) => nonPersonNameTerms.has(token)) || isDocumentHeading(name))) return
    if (!explicit && isTopicName(text, start, end, normalizedName)) return
    if (!explicit && !hasNameContext(text, { start, end })) return
    const confidence = explicit ? 0.84 : 0.68
    addDetection(result, normalized, 'person_name', start, end, confidence, subject === 'student' ? 'high' : 'medium', subject,
      privacyContext, explicit ? 'Nombre asociado explícitamente a una persona o rol' : 'Nombre propio con una señal local de referencia a una persona')
    people.push({ start, end, name: normalizedName, subject })
    normalizedNameSpans.push({ start, end })
  }

  for (const match of matches(roleName, text)) {
    const name = match[2] ?? ''
    if (!name) continue
    const start = (match.index ?? 0) + match[0].lastIndexOf(name)
    const subject: Subject = /^(?:docente|maestra|maestro|profesor|profesora|profe)$/iu.test(match[1] ?? '') ? 'teacher' : 'student'
    registerPerson(start, start + name.length, name, subject, true)
  }

  for (const match of matches(fullName, text)) {
    let name = match[1] ?? ''
    let start = match.index ?? 0
    let tokens = name.split(/\s+/u)
    while (tokens.length >= 3 && nonNameOpeners.has(tokens[0]?.toLocaleLowerCase('es-UY') ?? '')) {
      const skipped = name.indexOf(' ')
      name = name.slice(skipped + 1)
      start += skipped + 1
      tokens = name.split(/\s+/u)
    }
    if (!name || nonNameOpeners.has(tokens[0]?.toLocaleLowerCase('es-UY') ?? '')) continue
    registerPerson(start, start + name.length, name, contextualSubject(text, { start, end: start + name.length }, schoolContext.test(text)), false)
  }
  for (const match of matches(explicitAlias, text)) {
    const name = match[1] ?? ''
    if (!name) continue
    const start = (match.index ?? 0) + match[0].lastIndexOf(name)
    registerPerson(start, start + name.length, name, contextualSubject(text, { start, end: start + name.length }, schoolContext.test(text)), true)
  }

  const aliasOwners = new Map<string, Set<string>>()
  for (const person of people) {
    for (const token of person.name.split(/\s+/u).filter((part) => part.length >= 3 && !/^(?:de|del|la|las|los|y)$/u.test(part))) {
      const owners = aliasOwners.get(token) ?? new Set<string>()
      owners.add(person.name)
      aliasOwners.set(token, owners)
    }
  }
  const personRanges = people.map(({ start, end }) => ({ start, end }))
  for (const [alias, owners] of aliasOwners) {
    const expression = new RegExp(`(?<![\\p{L}])${alias.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?![\\p{L}])`, 'giu')
    for (const match of matches(expression, text)) {
      const start = match.index ?? 0
      const end = start + match[0].length
      if (personRanges.some((range) => start >= range.start && end <= range.end)) continue
      if (owners.size > 1) {
        if (!hasNameContext(text, { start, end })) continue
        addDetection(result, normalized, 'indirect_identifier', start, end, 0.96, 'critical', 'student', privacyContext,
          'Referencia breve compatible con más de una persona identificada')
      } else {
        const owner = people.find((person) => owners.has(person.name))
        addDetection(result, normalized, 'person_name', start, end, 0.9, owner?.subject === 'teacher' ? 'medium' : 'high', owner?.subject ?? 'unknown', privacyContext,
          'Referencia posterior al nombre detectado', true)
        normalizedNameSpans.push({ start, end })
      }
    }
  }

  const healthPatterns = [
    /\b(?:diagn[oó]stico(?:\s+de)?\s+[\p{L}-]+|medicaci[oó]n|medicamento|inhalador|tratamiento(?:\s+(?:m[eé]dico|psicol[oó]gico|psicopedag[oó]gico))?|dislexia|tdah|ansiedad|depresi[oó]n|alergia|intolerancia|asma|epilepsia|diabetes|convulsi[oó]n|autismo|hipoacusia|baja visi[oó]n|discapacidad(?:\s+[\p{L}-]+)?|lesi[oó]n(?:\s+[\p{L}-]+)?|intolerancia alimentaria|se marea|trastorno(?:\s+[\p{L}-]+)?|crisis de ansiedad|mareos?|fatiga cr[oó]nica|intolerancia|tiempo adicional|ejercicios de pronunciaci[oó]n)\b/giu,
    /\b(?:apoyo|acompa[nñ]amiento)\s+(?:psicopedag[oó]gic[oa]|fonoaudiol[oó]gic[oa]|de psicomotricidad|para la comunicaci[oó]n|de comunicaci[oó]n|para (?:organizarse|leer|escribir|regularse|regular emociones))\b/giu,
    /\b(?:dificultades?\s+(?:espec[ií]ficas?\s+)?(?:de aprendizaje|de movilidad|para leer|para escribir|de lectura|de escritura)|le cuesta\s+(?:leer|escribir|concentrarse|organizarse|regularse|seguir instrucciones|decodificar textos|sostener la atenci[oó]n|pronunciar|tolerar ruidos)|sobrecarga sensorial|se angustia|se sobrecarga|espacio de calma|tolerar ruidos fuertes|adaptaci[oó]n por [\p{L}-]+|adecuaci[oó]n por [\p{L}-]+|evitar exposici[oó]n al sol|exposici[oó]n al sol|condici[oó]n cr[oó]nica|dolor cr[oó]nico)\b/giu
  ]
  for (const pattern of healthPatterns) {
    for (const span of occurrences(pattern, text)) {
      const range = sentenceRange(text, span.start)
      const clause = text.slice(range.start, range.end)
      const person = people.find((item) => item.start >= range.start && item.end <= range.end)
      const individualized = Boolean(person) ||
        /\b(?:estudiante|ni[nñ]o|ni[nñ]a|alumno|persona|paciente|su salud|su diagn[oó]stico|su tratamiento|carpeta|ficha|informe|registro m[eé]dico|plan(?: de cuidados)?)\b/iu.test(clause) ||
        /(?<![\p{L}\p{N}_])(?:tiene|presenta)\s+(?:diagn[oó]stico|asma|ansiedad|depresi[oó]n|alergia|epilepsia|diabetes|asma|una crisis|fatiga cr[oó]nica|intolerancia|tiempo adicional|ejercicios de pronunciaci[oó]n)|(?<![\p{L}\p{N}_])(?:recibe|usa|toma)\s+(?:medicaci[oó]n|medicamento|inhalador|tratamiento)(?![\p{L}\p{N}_])/iu.test(clause)
      if (individualized) {
        const subject: Subject = person?.subject ?? (/\b(?:docente|maestra?|profesor(?:a)?|profe)\b/iu.test(clause) ? 'teacher' : /\b(?:estudiante|ni[nñ]o|ni[nñ]a|alumno)\b/iu.test(clause) ? 'student' : 'unknown')
        addDetection(result, normalized, 'health', span.start, span.end, 0.9, 'critical', subject, privacyContext,
        'Señal de salud o apoyo individual vinculada a una persona')
      }
    }
  }

  const kinship = /(?<![\p{L}\p{N}_])(?:madre|mam[aá]|padre|pap[aá]|abuela|abuelo|hermana|hermano|t[ií]a|t[ií]o|prima|primo|madrina|padrino|padrastro|madrastra|tutor(?:a)?|progenitor(?:a)?|referente(?:\s+afectivo|\s+familiar)|persona adulta responsable|persona adulta|familia amiga|familiares|referentes? familiares|vecin[oa]s?|cuidador(?:a|es|as)?|guarda|custodia|tutela)(?![\p{L}\p{N}_])/giu
  const familyAction = /(?<![\p{L}\p{N}_])(?:vive|convive|se queda|lo pasa a buscar|la pasa a buscar|viene a buscar(?:lo|la|los|las)?|retirar(?:lo|la|los|las)?|retirarle|busca|avis[oó]|avis[oó]n|lo retira|la retira|retira|cuida|acompa[nñ]a|autoriz[oó]|custodia|queda como contacto|qued[oó] como contacto|est[aá] a cargo|vuelve con|viene a buscar|altern[aá]|pasa(?:\s+(?:los fines de semana|parte de la semana|los d[ií]as de semana))? (?:con|en casa de(?:l| la| los| las)?)|llama|llam[oó]|llamar|pidi[oó]|se ocupa de|acompa[nñ]ar|est[aá] vinculad[oa] a|est[aá] compartid[oa])(?![\p{L}\p{N}_])/iu
  for (const clauseSpan of clauses(text)) {
    const clauseStart = clauseSpan.start
    const clause = text.slice(clauseSpan.start, clauseSpan.end)
    const relatives = [
      ...occurrences(kinship, clause),
      ...occurrences(/(?<![\p{L}\p{N}_])su familia(?![\p{L}\p{N}_])/giu, clause)
    ]
    const action = familyAction.exec(clause)
    const responsibleKinship = /\bpersona adulta responsable\b.{0,55}\b(?:es|fue)\s+(?:su\s+)?(?:madre|padre|abuela|abuelo|hermana|hermano|t[ií]a|t[ií]o|tutora?|progenitor(?:a)?)\b/iu.exec(clause)
    const hasPerson = people.some((person) => person.start >= clauseStart && person.end <= clauseStart + clause.length) || /\b(?:estudiante|ni[nñ]o|ni[nñ]a|alumno|docente|maestra?|profesor(?:a)?|persona|paciente|familia|nombre|apodo)\b/iu.test(clause)
    if (!relatives.length || (!action && !responsibleKinship) || !hasPerson) continue
    const relation = action ?? responsibleKinship!
    const starts = [...relatives.map((span) => span.start), relation.index ?? 0]
    const start = clauseStart + Math.min(...starts)
    const end = clauseStart + clause.length
    const nameSpans = normalizedNameSpans.filter((span) => span.start < end && start < span.end)
      .map((span) => ({ start: Math.max(start, span.start), end: Math.min(end, span.end) }))
      .sort((left, right) => left.start - right.start)
    let segmentStart = start
    for (const nameSpan of nameSpans) {
      if (nameSpan.start > segmentStart) {
        addDetection(result, normalized, 'family_relation', segmentStart, nameSpan.start, 0.86, 'high', 'family', privacyContext,
          'Vínculo familiar junto con una relación de cuidado, convivencia o retiro')
      }
      segmentStart = Math.max(segmentStart, nameSpan.end)
    }
    if (segmentStart < end) {
      addDetection(result, normalized, 'family_relation', segmentStart, end, 0.86, 'high', 'family', privacyContext,
        'Vínculo familiar junto con una relación de cuidado, convivencia o retiro')
    }
  }

  const gradeSignals = /(?<![\p{L}\p{N}_])(?:obtuvo|alcanz[oó]|logr[oó]|se sac[oó]|le fue|calificaci[oó]n|asistencia|nota|promedio|puntaje|resultado|registra|registr[oó]|aciertos|nivel|promoci[oó]n|aprob[oó]|reprob[oó]|exoner[oó]|desempe[nñ]o|devoluci[oó]n|seguimiento|registro|ficha de avance|evaluaci[oó]n|prueba|r[uú]brica|acta|bolet[ií]n|asigna|figura)(?![\p{L}\p{N}_])/giu
  const gradeOutcome = /\b(?:(?:tiene|qued[oó]|sac[oó])\s+(?:(?:un|con|en)\s+)?|le pusieron\s+|le qued[oó]\s+(?:un\s+)?)\d{1,2}(?:[,.]\d{1,2})?(?:\s*(?:\/|sobre)\s*\d{1,3})?\b/iu
  const academicSubject = /\b(?:ciencias?|matem[aá]tica|lengua|lectura|escritura|idioma|comprensi[oó]n|prueba|control|evaluaci[oó]n|materia|asignatura|promedio|bolet[ií]n|calificaci[oó]n|recuperaci[oó]n|informe de avance|nota)\b/iu
  const gradeValue = /(?<![\p{L}\p{N}_/-])(?:\d{1,2}(?:[,.]\d{1,2})?(?:\s*(?:\/|sobre)\s*\d{1,3})?%?|insuficiente|aprobado|aprobada|bajo|básico|básica|en proceso|inicial|avanzado|pendiente)(?![\p{L}\p{N}_/-])/iu
  const gradeHeader = /\b(?:bolet[ií]n|acta|evaluaci[oó]n individual|registro de estudiantes?|planilla de calificaciones|ficha de avance|r[uú]brica individual|devoluci[oó]n)\b/iu
  for (const clauseSpan of clauses(text)) {
    const clauseStart = clauseSpan.start
    const clause = text.slice(clauseSpan.start, clauseSpan.end)
    const signals = occurrences(gradeSignals, clause)
    const namedOrRole = people.some((person) => person.start >= clauseStart && person.end <= clauseStart + clause.length) || /\b(?:estudiante|estudiantes|alumn[oa]s?)\b/iu.test(clause)
    const structuredPrevious = clauseStart > 0 && (() => { const prior = text.slice(Math.max(0, clauseStart - 90), clauseStart); return gradeContextCue.test(prior) && gradeContextValue.test(prior) })()
    const followingClause = text.slice(clauseSpan.end, Math.min(text.length, clauseSpan.end + 90))
    const outcomeWithSubject = (gradeOutcome.test(clause) && (academicSubject.test(clause) || academicSubject.test(followingClause))) || structuredPrevious
    if ((!signals.length && !outcomeWithSubject) || (!gradeValue.test(clause) && !structuredPrevious) || !(namedOrRole || gradeHeader.test(clause))) continue
    const start = clauseStart + (signals[0]?.start ?? Math.max(0, clause.search(gradeOutcome)))
    const end = clauseStart + clause.length
    addDetection(result, normalized, 'student_record', start, end, 0.92, 'critical', 'student', privacyContext,
      'Resultado o evaluación asociado a una persona o registro de estudiantes')
  }

  const schoolPlace = /\b(?:escuela|liceo|colegio|centro educativo|anexo)\b/iu
  const groupCue = /\b(?:grupo|clase|grado|turno|[1-6]\.[ºo])\s*(?:n(?:ro|[úu]mero)?\s*)?[\p{L}\d-]+/iu
  const uniqueCue = /(?<![\p{L}\p{N}_])(?:[uú]nic[oa]s?|sol[oa]s?|[uú]nicamente|la [uú]nica persona|el [uú]nico estudiante|la m[aá]s (?:chica|chico|joven)|quien (?:fue|perdi[oó]|gan[oó]|qued[oó])|la persona que)(?![\p{L}\p{N}_])/iu
  const rareAttribute = /(?<![\p{L}\p{N}_])(?:zurdo|zurda|yeso|muletas|silla de ruedas|transporte adaptado|uniforme [\p{L}-]+|bandone[oó]n|guitarra [\p{L}-]+|lentes rojos?|vend(?:e|i[oó]) (?:tortas|en la feria)|entrevistad[oa]|perdi[oó] (?:los lentes|al perro)|cruza el puente|viaja en (?:el |la )?\d{2,3}|usa bicicleta|atrapad[oa] en (?:el |la )?[\p{L}-]+)(?![\p{L}\p{N}_])/iu
  const event = /(?<![\p{L}\p{N}_])(?:inundaci[oó]n|crecida|temporal|incendio|accidente|corte de ruta|apag[oó]n|tormenta|feria|noticia|concurso|qued[oó] atrapad[oa]|perdi[oó]|quebr[oó]|falt[oó]|sufri[oó]|sube el arroyo)(?![\p{L}\p{N}_])/iu
  const locality = /(?<![\p{L}\p{N}_])(?:barrio(?:\s+[\p{L}-]+)?|paraje(?:\s+[\p{Lu}][\p{L}-]+)?|ruta\s+\d+|pueblo|localidad|caser[ií]o|zona rural|complejo nuevo|taller rural|cerca del? [\p{L}-]+|hospital local|puente|frente a(?:l)?|junto al|estaci[oó]n|arroyo|desde (?:el |la )?[\p{Lu}][\p{L}-]+|viene de [\p{Lu}][\p{L}-]+)(?![\p{L}\p{N}_])/iu
  const studentCue = /\b(?:estudiante|estudiantes|alumn[oa]s?|ni[nñ]o|ni[nñ]a|joven|persona|grupo|taller)\b/iu
  const enrollmentCue = /\b(?:estudia|cursa|asiste|concurre|est[aá]\s+inscript[oa]|pertenece)\b/iu
  for (const clauseSpan of clauses(text)) {
    const clauseStart = clauseSpan.start
    const clause = text.slice(clauseSpan.start, clauseSpan.end)
    const hasSchool = schoolPlace.test(clause) || groupCue.test(clause)
    const hasGroup = groupCue.test(clause)
    const namedEnrollment = hasSchool && hasGroup && enrollmentCue.test(clause)
    const uniqueSchoolCombination = (hasSchool && uniqueCue.test(clause) && (rareAttribute.test(clause) || event.test(clause) || locality.test(clause) || hasGroup)) ||
      (hasSchool && (uniqueCue.test(clause) || rareAttribute.test(clause)) && event.test(clause))
    const eventLocationCombination = studentCue.test(clause) && event.test(clause) && locality.test(clause)
    const uniqueStudentLocation = studentCue.test(clause) && uniqueCue.test(clause) && locality.test(clause)
    const rareStudentLocation = studentCue.test(clause) && rareAttribute.test(clause) && locality.test(clause)
    if (!namedEnrollment && !uniqueSchoolCombination && !eventLocationCombination && !uniqueStudentLocation && !rareStudentLocation) continue
    addDetection(result, normalized, 'indirect_identifier', clauseStart, clauseStart + clause.length, 0.9, 'critical', 'student', privacyContext,
      'Combinación de contexto educativo y señales que pueden singularizar a una persona')
  }

  return result.sort((left, right) => left.start - right.start || right.end - left.end)
}
