import assert from 'node:assert/strict'
import { analyzeText, analyzeImage, analyzeFile, analyzeTextWithLocalModel, createMemoryPseudonymMap, createPolicy, normalizeText, sanitize, evaluateRisk } from '../dist/index.js'
import { validUruguayCheckDigit } from '../dist/detectors/identifiers.js'
import { classifyOcrResult } from '../dist/image/imageCandidatePipeline.js'

const ocrBase = { status: 'blocked', supported: true, analyzed: false, imageBlocked: true, transmittable: false, detections: [], regions: [] }
assert.equal(classifyOcrResult({ ...ocrBase, error: { code: 'LOW_CONFIDENCE', message: 'safe' } }), 'uncertain')
assert.equal(classifyOcrResult({ ...ocrBase, error: { code: 'OCR_FAILED', message: 'safe' } }), 'processing_error')
assert.equal(classifyOcrResult({ ...ocrBase, error: { code: 'TIMEOUT', message: 'safe' } }), 'processing_error')
assert.equal(classifyOcrResult({ ...ocrBase, error: { code: 'INVALID_LOCAL_ASSETS', message: 'safe' } }), 'processing_error')
assert.equal(classifyOcrResult({ ...ocrBase, error: { code: 'TEXT_ANALYSIS_FAILED', message: 'safe' } }), 'analysis_failed')
assert.equal(classifyOcrResult({ ...ocrBase, supported: false, status: 'unsupported', error: { code: 'UNSUPPORTED_IMAGE', message: 'safe' } }), 'unsupported')
assert.equal(classifyOcrResult({ ...ocrBase, status: 'analyzed', analyzed: true, textAnalysis: { blocked: false }, detections: [] }), 'analyzed_no_sensitive_text')
assert.equal(classifyOcrResult({ ...ocrBase, status: 'blocked', analyzed: true, textAnalysis: { blocked: true }, detections: [] }), 'policy_blocked')
assert.equal(classifyOcrResult({ ...ocrBase, status: 'blocked', analyzed: true, textAnalysis: { blocked: true }, detections: [{ category: 'uruguay_id' }] }), 'sensitive_detected')

const normalized = normalizeText('  CI: １２３ 4567-8  ')
assert.equal(normalized.text, 'CI: 123 4567-8')
const original = 'Antes 🙂, CI 1234567-8 después'
const mapped = normalizeText(original)
const start = mapped.text.indexOf('1234567')
const range = mapped.toOriginalRange(start, start + 9)
assert.equal(original.slice(range.start, range.end), '1234567-8')
const collapsed = normalizeText('A  🙂\tB')
const bIndex = collapsed.text.indexOf('B')
const bRange = collapsed.toOriginalRange(bIndex, bIndex + 1)
assert.equal('A  🙂\tB'.slice(bRange.start, bRange.end), 'B')

assert.equal(validUruguayCheckDigit('1234567', 2), true)
assert.equal(validUruguayCheckDigit('1234567', 8), false)
assert.equal(validUruguayCheckDigit('12345', 8), true)
const ci = await analyzeText('La cédula es 1.234.567-2.')
assert.equal(ci.transmittable, false)
assert.equal(ci.detections.filter((d) => d.category === 'uruguay_id').length, 1)
const ciSpan = ci.detections.find((d) => d.category === 'uruguay_id')
const labSchoolPdfText = 'INFORME ESCOLAR FICTICIO  Muestra local de Chispa Shield Lab  Unidad: Historia · Material de demostración  Identificador de prueba: CI 1234567-2  Documento sintético; no pertenece a ninguna institución real.'
const labSchoolPdfAnalysis = await analyzeText(labSchoolPdfText)
assert.deepEqual(labSchoolPdfAnalysis.detections.map((detection) => detection.category), ['uruguay_id'])
assert.equal(labSchoolPdfAnalysis.detections.some((detection) => detection.category === 'student_record'), false)
assert.equal(labSchoolPdfAnalysis.risk?.action, 'sanitize')
assert.equal('La cédula es 1.234.567-2.'.slice(ciSpan.start, ciSpan.end), '1.234.567-2')
const wrongCi = await analyzeText('La cédula es 1.234.567-8.')
assert.equal(wrongCi.detections.some((d) => d.category === 'uruguay_id'), false)
const plainCi = await analyzeText('CI 12345672')
assert.equal(plainCi.detections.some((d) => d.category === 'uruguay_id'), true)
const unlabelledCi = await analyzeText('12345672')
assert.equal(unlabelledCi.detections.some((d) => d.category === 'uruguay_id'), true)

const identifiers = await analyzeText('Contacto correo ana arroba escuela punto uy y teléfono +598 99 123 456')
assert.equal(identifiers.detections.some((d) => d.category === 'email'), true)
assert.equal(identifiers.detections.some((d) => d.category === 'phone'), true)
const falseEmail = await analyzeText('La arroba se estudia en clase y el punto final va al cierre.')
assert.equal(falseEmail.detections.some((d) => d.category === 'email'), false)
const birth = await analyzeText('Nació el 03/04/2015; la clase empieza el 05/03/2026.')
assert.equal(birth.detections.filter((d) => d.category === 'birth_date').length, 1)
const writtenBirth = await analyzeText('Nació el 3 de abril de 2015.')
assert.equal(writtenBirth.detections.some((d) => d.category === 'birth_date'), true)
const ordinaryDate = await analyzeText('La clase del 03/04/2015 trata historia.')
assert.equal(ordinaryDate.detections.some((d) => d.category === 'birth_date'), false)

const nameText = 'La estudiante Ana Pérez necesita una propuesta de lectura.'
const nameResult = await analyzeText(nameText)
const name = nameResult.detections.find((d) => d.category === 'person_name')
assert.ok(name)
const callerSuppliedOverlaps = await sanitize(nameText, [
  { category: 'health', start: 0, end: 10 },
  { category: 'uruguay_id', start: 5, end: 14 }
], createPolicy(), { mode: 'marker' })
assert.equal(callerSuppliedOverlaps.status, 'sanitized', 'sanitize must reanalyze instead of trusting or rejecting overlapping caller detections')
assert.equal(callerSuppliedOverlaps.text?.includes('Ana Pérez'), false)
const nameWithUnicodePrefix = '🙂 Hoy Aitana Rocha presentó su cuaderno.'
const unicodeName = (await analyzeText(nameWithUnicodePrefix)).detections.find((detection) => detection.category === 'person_name')
assert.ok(unicodeName)
assert.equal(nameWithUnicodePrefix.slice(unicodeName.start, unicodeName.end), 'Aitana Rocha')
const weakenedNamePolicy = createPolicy({ rules: { person_name: { action: 'allow', nonOverridable: true } } })
const nameUnderWeakenedPolicy = await analyzeText(nameText, { policy: weakenedNamePolicy })
assert.equal(nameUnderWeakenedPolicy.risk?.action, 'sanitize')
const nameCannotPassThrough = await sanitize(nameText, nameUnderWeakenedPolicy.detections, weakenedNamePolicy, { mode: 'marker' })
assert.equal(nameCannotPassThrough.status, 'sanitized')
assert.equal(nameCannotPassThrough.text?.includes('Ana Pérez'), false)
const pseudonyms = createMemoryPseudonymMap()
const clean = await sanitize(nameText, [name], createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.equal(clean.status, 'sanitized')
assert.equal(clean.transmittable, false)
assert.match(clean.text, /Estudiante 1/u)
assert.equal(clean.text?.includes('Ana Pérez'), false)
const secondNameText = 'La estudiante Ana Pérez conversa con la estudiante Berta Silva.'
const secondNameDetections = (await analyzeText(secondNameText)).detections.filter((d) => d.category === 'person_name')
const twoNames = await sanitize(secondNameText, secondNameDetections, createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.equal(twoNames.status, 'sanitized')
assert.equal((twoNames.text?.match(/Estudiante 1/gu) ?? []).length, 1)
assert.equal((twoNames.text?.match(/Estudiante 2/gu) ?? []).length, 1)
const aliasText = 'La estudiante Ana Pérez necesita apoyo. Ana tiene el cuaderno listo.'
const aliasAnalysis = await analyzeText(aliasText)
const aliasClean = await sanitize(aliasText, aliasAnalysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.equal(aliasClean.status, 'sanitized')
assert.equal(aliasClean.text?.includes('Ana Pérez'), false)
assert.equal(aliasClean.text?.includes('Ana tiene'), false)
assert.equal((aliasClean.text?.match(/Estudiante 1/gu) ?? []).length, 2)
const ambiguousAliasText = 'La estudiante Ana Pérez y la estudiante Ana Gómez entregaron tareas. Ana necesita ayuda.'
assert.equal((await analyzeText(ambiguousAliasText)).status, 'blocked')
const duplicateFullNamesText = 'La estudiante Ana Pérez y la estudiante Ana Gómez entregaron tareas.'
const duplicateFullNamesMap = createMemoryPseudonymMap()
const duplicateFullNamesAnalysis = await analyzeText(duplicateFullNamesText)
const duplicateFullNamesClean = await sanitize(duplicateFullNamesText, duplicateFullNamesAnalysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms: duplicateFullNamesMap })
assert.equal(duplicateFullNamesClean.status, 'sanitized')
assert.equal((duplicateFullNamesClean.text?.match(/Estudiante 1/gu) ?? []).length, 1)
assert.equal((duplicateFullNamesClean.text?.match(/Estudiante 2/gu) ?? []).length, 1)
duplicateFullNamesMap.destroy()
const contextualAliasText = 'En el grupo 3, Ana Pérez faltó. Ana necesita ayuda.'
const contextualAliasAnalysis = await analyzeText(contextualAliasText)
const contextualAliasClean = await sanitize(contextualAliasText, contextualAliasAnalysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.equal(contextualAliasClean.status, 'sanitized')
assert.equal(contextualAliasClean.text?.includes('Ana Pérez'), false)
assert.equal(contextualAliasClean.text?.includes('Ana necesita'), false)
const surnameAliasText = 'La estudiante Ana Pérez faltó. Pérez necesita apoyo.'
const surnameAliasAnalysis = await analyzeText(surnameAliasText)
const surnameAliasClean = await sanitize(surnameAliasText, surnameAliasAnalysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.equal(surnameAliasClean.status, 'sanitized')
assert.equal(surnameAliasClean.text?.includes('Pérez necesita'), false)
const sameFirstDifferentPerson = await sanitize('La estudiante Ana Gómez entrega su tarea.', (await analyzeText('La estudiante Ana Gómez entrega su tarea.')).detections, createPolicy(), { mode: 'pseudonym', pseudonyms })
assert.ok(['blocked', 'failed'].includes(sameFirstDifferentPerson.status))
const historicNameText = 'La estudiante Artigas compartió una lectura.'
const historicNameAnalysis = await analyzeText(historicNameText)
assert.equal(historicNameAnalysis.detections.some((detection) => detection.category === 'person_name'), true)
const historicNameClean = await sanitize(historicNameText, historicNameAnalysis.detections, createPolicy(), { mode: 'marker' })
assert.equal(historicNameClean.status, 'sanitized')
assert.equal(historicNameClean.text?.includes('Artigas'), false)
assert.equal(pseudonyms.destroyed, false)
pseudonyms.destroy()
assert.equal(pseudonyms.destroyed, true)
assert.throws(() => pseudonyms.getOrCreateNext('ana pérez', 'Estudiante'), /PSEUDONYM_MAP_DESTROYED/u)

const health = await analyzeText('La estudiante Ana Pérez tiene diagnóstico de dislexia en la escuela.')
assert.equal(health.status, 'blocked')
const healthWithoutSchool = await analyzeText('Tiene diagnóstico de dislexia.')
assert.equal(healthWithoutSchool.status, 'blocked')
assert.equal(healthWithoutSchool.detections.some((detection) => detection.category === 'health' && detection.subject === 'unknown'), true)
for (const text of [
  'El informe individual señala que Josefina Méndez requiere apoyo para organizarse por su TDAH.',
  'En el plan aparece una adecuación por discapacidad auditiva de Agustín Rivas.',
  'El informe menciona dificultades específicas de aprendizaje de Damián Guerra.'
]) {
  const analysis = await analyzeText(text)
  assert.equal(analysis.status, 'blocked')
  assert.equal(analysis.detections.some((detection) => detection.category === 'health'), true)
  assert.equal(analysis.detections.some((detection) => detection.category === 'person_name' && text.slice(detection.start, detection.end).length > 0), true)
}
const forcedPolicy = createPolicy({ rules: { health: { action: 'allow', nonOverridable: false }, uruguay_id: { action: 'allow' }, student_record: { action: 'allow' } } })
assert.equal(forcedPolicy.rules.health?.action, 'block')
for (const category of ['health', 'student_record', 'indirect_identifier']) {
  const forcedCritical = createPolicy({ rules: { [category]: { action: 'allow', nonOverridable: false } } })
  const criticalDetection = { category, start: 0, end: 1, confidence: 1, severity: 'critical', source: 'heuristic', subject: 'unknown', privacyContext: 'ambiguous', reasons: [] }
  assert.equal(evaluateRisk([criticalDetection], {}, forcedCritical).action, 'block', `${category} must remain blocked after a detection`)
}
const healthText = 'La estudiante tiene diagnóstico de dislexia en la escuela.'
const healthDetection = { category: 'health', start: 0, end: 'La estudiante tiene diagnóstico'.length, confidence: 1, severity: 'critical', source: 'heuristic', subject: 'student', reasons: ['texto sensible sintético'] }
const blocked = await sanitize(healthText, [healthDetection], forcedPolicy)
assert.equal(blocked.status, 'blocked')
assert.equal(blocked.transmittable, false)
assert.equal(JSON.stringify(blocked).includes('texto sensible sintético'), false)
const criticalWithoutCallerDetections = await sanitize(healthText, [], createPolicy())
assert.equal(criticalWithoutCallerDetections.status, 'blocked', 'sanitize must reanalyze critical content even when the caller supplies no detections')
assert.equal(criticalWithoutCallerDetections.transmittable, false)
const weakRule = createPolicy({ rules: { person_name: { action: 'warn' } } })
const mediumTeacherName = { category: 'person_name', start: 0, end: 4, confidence: 0.7, severity: 'medium', source: 'heuristic', subject: 'teacher', reasons: [] }
assert.equal(evaluateRisk([mediumTeacherName], {}, weakRule).action, 'warn')
assert.equal(evaluateRisk([mediumTeacherName], { userConfirmedFictional: true }, weakRule).action, 'allow')
const criticalId = { category: 'uruguay_id', start: 0, end: 1, confidence: 1, severity: 'critical', source: 'pattern', subject: 'unknown', reasons: [] }
assert.equal(evaluateRisk([criticalId], { userConfirmedFictional: true }, weakRule).action, 'sanitize', 'fiction confirmation must not reduce a direct identifier action')
const noContext = await analyzeText('La estudiante Ana Pérez.', { contextual: false })
assert.equal(noContext.status, 'failed')
assert.equal(noContext.blocked, true)
const forgedNoContextPolicy = await analyzeText('La estudiante Ana Pérez.', {
  contextual: false,
  policy: { rules: {}, contextualRequired: [], fictionalConfirmationMayReduceRisk: true }
})
assert.equal(forgedNoContextPolicy.status, 'failed')
assert.equal(forgedNoContextPolicy.blocked, true)
assert.equal(forgedNoContextPolicy.transmittable, false)
assert.equal(forgedNoContextPolicy.error?.code, 'CONTEXTUAL_UNAVAILABLE')
const lockedContextPolicy = createPolicy({ contextualRequired: [] })
assert.ok(lockedContextPolicy.contextualRequired?.includes('health'))
const unsupportedImage = await analyzeImage({})
assert.equal(unsupportedImage.status, 'unsupported')
assert.equal(unsupportedImage.blocked, true)
const configured = await analyzeText('Código interno ZX-55.', { identifiers: [{ name: 'registro', pattern: 'ZX-\\d{2}', flags: 'iu' }] })
assert.equal(configured.detections.some((d) => d.category === 'configured_id'), true)
const address = await analyzeText('Vive en la calle Rivera 123.')
assert.equal(address.detections.some((d) => d.category === 'address'), true)
const familyRecord = await analyzeText('La estudiante Ana Pérez vive con su madre en la Escuela Norte grupo 5A.')
assert.equal(familyRecord.detections.some((d) => d.category === 'family_relation'), true)
for (const text of [
  'Amparo Rodríguez vuelve con una familia amiga los viernes.',
  'Cuando Josefina Méndez tiene una crisis de ansiedad, la referente llama a su familia.',
  'La persona adulta responsable de Damián Guerra es su abuela.',
  'Lautaro Curbelo pasa parte de la semana en casa del padre y parte con la madre.',
  'La persona adulta que cuida a Renzo Cabrera trabaja en el turno de noche.',
  'La guarda de Bruno Acuña está compartida entre dos familiares.'
]) {
  assert.equal((await analyzeText(text)).detections.some((detection) => detection.category === 'family_relation'), true)
}
const familyRelationText = 'La prima de Franco Sanguinetti es quien lo acompaña en el ómnibus.'
const familyRelationAnalysis = await analyzeText(familyRelationText)
assert.equal(familyRelationAnalysis.detections.some((detection) => detection.category === 'family_relation' && detection.start < familyRelationAnalysis.detections.find((item) => item.category === 'person_name').end && familyRelationAnalysis.detections.find((item) => item.category === 'person_name').start < detection.end), false)
const familyRelationSanitized = await sanitize(familyRelationText, familyRelationAnalysis.detections, createPolicy(), { mode: 'remove' })
assert.equal(familyRelationSanitized.status, 'sanitized')
assert.equal(familyRelationSanitized.text?.includes('Sanguinetti'), false)
assert.equal(familyRelationSanitized.text?.includes('acompaña'), false)
const unicodeFamilyText = '🙂 La prima de  Franco Sanguinetti es quien lo acompaña en el ómnibus.'
const unicodeFamilyAnalysis = await analyzeText(unicodeFamilyText)
const unicodePerson = unicodeFamilyAnalysis.detections.find((detection) => detection.category === 'person_name')
assert.ok(unicodePerson)
assert.equal(unicodeFamilyAnalysis.detections.some((detection) => detection.category === 'family_relation' && detection.start < unicodePerson.end && unicodePerson.start < detection.end), false)
assert.equal((await sanitize(unicodeFamilyText, unicodeFamilyAnalysis.detections, createPolicy(), { mode: 'remove' })).status, 'sanitized')
const literaryFamily = await analyzeText('La docente de literatura explica que la madre de Hamlet es reina en la obra.')
assert.equal(literaryFamily.detections.some((detection) => detection.category === 'family_relation'), false)
assert.equal((await analyzeText('La madre de Hamlet aparece en el segundo acto de la obra.')).detections.some((detection) => detection.category === 'family_relation'), false)
assert.equal(familyRecord.detections.some((d) => d.category === 'indirect_identifier'), false)
assert.equal(familyRecord.detections.some((d) => d.category === 'person_name' && d.subject === 'student'), true)
for (const text of ['La familia de palabras de luz se trabaja en lengua.', 'La familia léxica es parte del ejercicio.']) {
  const analysis = await analyzeText(text)
  assert.equal(analysis.detections.some((d) => d.category === 'family_relation'), false)
  assert.equal(analysis.risk?.action, 'allow')
}
const gradeNoRole = await analyzeText('El boletín asigna a Victoria Silva un 7 en ciencias y un 5 en idioma.')
assert.equal(gradeNoRole.status, 'blocked')
assert.equal(gradeNoRole.detections.some((d) => d.category === 'student_record'), true)
const unassignedGroupGrade = await analyzeText('Se anotó “grupo 3” sin indicar escuela, persona ni evaluación.')
assert.equal(unassignedGroupGrade.risk?.action, 'allow')
const gradeVerbPhrase = await analyzeText('En ciencias, Aitana Rocha tiene un 7.')
assert.equal(gradeVerbPhrase.status, 'blocked')
assert.equal(gradeVerbPhrase.detections.some((d) => d.category === 'student_record'), true)
for (const text of [
  'Al cierre, Nahir Sequeira quedó con 6 en ciencias y debe recuperar matemática.',
  'A Mora Castro le pusieron 4 en el control de fracciones.'
]) assert.equal((await analyzeText(text)).detections.some((detection) => detection.category === 'student_record'), true)
const ordinaryCount = await analyzeText('Aitana Rocha tiene 7 lápices en la cartuchera.')
assert.equal(ordinaryCount.detections.some((d) => d.category === 'student_record'), false)
const ordinalIndirect = await analyzeText('En 6.º C está la única persona que vive frente al molino abandonado.')
assert.equal(ordinalIndirect.detections.some((d) => d.category === 'indirect_identifier'), true)
const datedFiction = await analyzeText('El 6.º capítulo de la novela transcurre en una ciudad ficticia.')
assert.equal(datedFiction.detections.some((d) => d.category === 'indirect_identifier'), false)
const weakIndirectPolicy = createPolicy({ rules: { indirect_identifier: { action: 'allow' } } })
const indirectWithWeakPolicy = await analyzeText('Estudia en Escuela Norte, grupo 5A.', { policy: weakIndirectPolicy })
assert.equal(indirectWithWeakPolicy.risk?.action, 'block')
const schoolSchedule = await analyzeText('En Escuela Norte, grupo 5A, hoy trabajamos fracciones.')
assert.equal(schoolSchedule.risk?.action, 'allow')
const indirectWithUniqueContext = await analyzeText('La única estudiante del grupo 5A de Escuela Norte usa muletas.', { policy: weakIndirectPolicy })
assert.equal(indirectWithUniqueContext.risk?.action, 'block')
const normalEducation = await analyzeText('Artigas escribió una carta para trabajar historia en clase.')
assert.equal(normalEducation.detections.some((d) => d.category === 'person_name'), false)
assert.equal(normalEducation.status, 'analyzed')
assert.equal(normalEducation.risk?.action, 'allow')
const authorReference = await analyzeText('La docente propone leer un cuento de Horacio Quiroga y conversar sobre el narrador.')
assert.equal(authorReference.detections.some((detection) => detection.category === 'person_name'), false)
const localityReference = await analyzeText('Una sola joven del turno tarde toma el ómnibus que sale de Baltasar Brum.')
assert.equal(localityReference.detections.some((detection) => detection.category === 'person_name'), false)
assert.equal(normalEducation.transmittable, false)
const teacher = await analyzeText('La docente Laura Gómez comparte una lectura.')
assert.equal(teacher.detections.some((d) => d.category === 'person_name' && d.subject === 'teacher'), true)
for (const text of [
  'La estudiante Ana Proyecto presentó su cuaderno.',
  'La docente Laura Editorial preparó la clase.',
  'La estudiante INFORME presentó el trabajo.'
]) assert.equal((await analyzeText(text)).detections.some((detection) => detection.category === 'person_name'), true)
const teacherAliasText = 'La docente Laura Gómez comparte una lectura. Laura prepara la actividad.'
const teacherAliasResult = await analyzeText(teacherAliasText)
const teacherAliasMap = createMemoryPseudonymMap()
const teacherAliasClean = await sanitize(teacherAliasText, teacherAliasResult.detections, createPolicy(), { mode: 'pseudonym', pseudonyms: teacherAliasMap })
assert.equal(teacherAliasClean.status, 'sanitized')
assert.equal(teacherAliasClean.text?.includes('Laura Gómez'), false)
assert.equal(teacherAliasClean.text?.includes('Laura prepara'), false)
assert.equal((teacherAliasClean.text?.match(/Docente 1/gu) ?? []).length, 2)
teacherAliasMap.destroy()
const crossTurnMap = createMemoryPseudonymMap()
const crossTurnFirst = 'La estudiante Ana Pérez necesita apoyo.'
const crossTurnFirstAnalysis = await analyzeText(crossTurnFirst)
assert.equal((await sanitize(crossTurnFirst, crossTurnFirstAnalysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms: crossTurnMap })).status, 'sanitized')
const crossTurnSecond = 'Ana trae el cuaderno azul.'
assert.equal((await analyzeText(crossTurnSecond)).detections.some((detection) => detection.category === 'person_name'), false)
const crossTurnClean = await sanitize(crossTurnSecond, [], createPolicy(), { mode: 'pseudonym', pseudonyms: crossTurnMap })
assert.equal(crossTurnClean.status, 'sanitized')
assert.equal(crossTurnClean.text?.includes('Ana'), false)
assert.equal(crossTurnClean.text?.includes('Estudiante 1'), true)
crossTurnMap.destroy()
const grade = await analyzeText('Boletín de estudiantes: la nota es 8.')
assert.equal(grade.status, 'blocked')
const phoneWithoutCountry = await analyzeText('Celular 099 123 456')
assert.equal(phoneWithoutCountry.detections.some((d) => d.category === 'phone'), true)
const otherPhone = await analyzeText('Contacto +1 212 555 0100')
assert.equal(otherPhone.detections.some((d) => d.category === 'phone'), true)
const phoneWithUruguayPrefix = await analyzeText('En el formulario quedó +598 93 123 413.')
assert.equal(phoneWithUruguayPrefix.detections.some((d) => d.category === 'phone'), true)
assert.equal(phoneWithUruguayPrefix.detections.some((d) => d.category === 'uruguay_id'), false)
const shortCi = await analyzeText('CI 12345-8')
assert.equal(shortCi.detections.some((d) => d.category === 'uruguay_id'), true)
const invalidInput = await analyzeText(null)
assert.equal(invalidInput.status, 'failed')
assert.equal(invalidInput.transmittable, false)

// JS callers may supply null or malformed options despite TypeScript types.
// The privacy-facing API must return a blocked result instead of throwing.
for (const badOptions of [null, false, [], 'unexpected']) {
  const invalidTextOptions = await analyzeText('Texto ficticio de prueba', badOptions)
  assert.equal(invalidTextOptions.status, 'failed')
  assert.equal(invalidTextOptions.blocked, true)
  assert.equal(invalidTextOptions.transmittable, false)
  const invalidFileOptions = await analyzeFile(new TextEncoder().encode('Texto de prueba'), badOptions)
  assert.equal(invalidFileOptions.status, 'failed')
  assert.equal(invalidFileOptions.blocked, true)
  assert.equal(invalidFileOptions.transmittable, false)
  const invalidSanitizeOptions = await sanitize('La estudiante Ana Pérez.', [], createPolicy(), badOptions)
  assert.equal(invalidSanitizeOptions.status, 'failed')
  assert.equal(invalidSanitizeOptions.blocked, true)
  assert.equal(invalidSanitizeOptions.transmittable, false)
}
const invalidSanitizePolicy = await sanitize('La estudiante Ana Pérez.', [], 'invalid')
assert.equal(invalidSanitizePolicy.status, 'failed')
assert.equal(invalidSanitizePolicy.blocked, true)
const malformedPolicy = await analyzeText('La estudiante Ana Pérez.', { policy: {} })
assert.equal(malformedPolicy.status, 'failed')
assert.equal(malformedPolicy.blocked, true)
assert.equal(malformedPolicy.transmittable, false)
const malformedSanitizePolicy = await sanitize('La estudiante Ana Pérez.', [], {})
assert.equal(malformedSanitizePolicy.status, 'failed')
assert.equal(malformedSanitizePolicy.blocked, true)
const malformedModel = await analyzeTextWithLocalModel('Texto ficticio de prueba', null)
assert.equal(malformedModel.status, 'failed')
assert.equal(malformedModel.blocked, true)
assert.equal(malformedModel.transmittable, false)
const emptyModelUrl = await analyzeTextWithLocalModel('Texto ficticio de prueba', { modelUrl: '' })
assert.equal(emptyModelUrl.status, 'failed')
assert.equal(emptyModelUrl.blocked, true)
const invalidModelOptions = await analyzeTextWithLocalModel('Texto ficticio de prueba', { modelUrl: './local-model.js' }, null)
assert.equal(invalidModelOptions.status, 'failed')
assert.equal(invalidModelOptions.blocked, true)
const tooLong = await analyzeText('x'.repeat(20_001))
assert.equal(tooLong.status, 'failed')
const invalidPattern = await analyzeText('código', { identifiers: [{ name: 'code', pattern: '[' }] })
assert.equal(invalidPattern.status, 'failed')
assert.equal(invalidPattern.error?.code, 'ANALYSIS_FAILED')
const catastrophicPattern = await analyzeText(`${'a'.repeat(100)}!`, { identifiers: [{ name: 'untrusted', pattern: '(a+)+$' }] })
assert.equal(catastrophicPattern.status, 'failed')
const unsupportedFile = await analyzeFile({ name: 'private.txt' })
assert.equal(unsupportedFile.status, 'unsupported')
assert.equal(unsupportedFile.blocked, true)

// Los resultados serializables contienen categorías y rangos, nunca valores detectados.
const witness = 'TESTIGO-SINTETICO-ANA-PEREZ-7719'
const witnessResult = await analyzeText(`La estudiante ${witness} requiere apoyo.`)
assert.equal(JSON.stringify(witnessResult).includes(witness), false)
assert.equal(JSON.stringify(evaluateRisk(witnessResult.detections)).includes(witness), false)
const hostileReason = { ...name, reasons: [witness] }
assert.equal(JSON.stringify(evaluateRisk([hostileReason])).includes(witness), false)

const forgedName = { ...name, start: 100, end: 110 }
const rejectsForgedOffsets = await sanitize(nameText, [forgedName], createPolicy())
assert.equal(rejectsForgedOffsets.status, 'failed')
const ignoresForgedOmission = await sanitize(nameText, [], createPolicy(), { mode: 'marker' })
assert.equal(ignoresForgedOmission.status, 'sanitized')
assert.equal(ignoresForgedOmission.text?.includes('Ana Pérez'), false)
assert.equal(JSON.stringify(ignoresForgedOmission).includes('Ana Pérez'), false)

const privateMap = createMemoryPseudonymMap()
const marker = privateMap.getOrCreateNext('ana pérez', 'Estudiante', 'Ana Pérez')
assert.equal(privateMap.restoreForPrivateView(`Respuesta para ${marker}.`), 'Respuesta para Ana Pérez.')
assert.equal(JSON.stringify(privateMap).includes('Ana Pérez'), false)
privateMap.destroy()
assert.throws(() => privateMap.restoreForPrivateView(`Respuesta para ${marker}.`), /PSEUDONYM_MAP_DESTROYED/u)
assert.throws(() => privateMap.getOrCreateNext('luz rojas', 'Estudiante'), /PSEUDONYM_MAP_DESTROYED/u)
console.log('Shield core tests passed (synthetic cases only).')
