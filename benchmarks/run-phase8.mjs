import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { cpus, platform, release, totalmem } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeFile, analyzeText } from '../dist/index.js'

const root = dirname(fileURLToPath(import.meta.url))
const fixturePath = resolve(root, 'phase8-cases.json')
const fixtureBytes = await readFile(fixturePath)
const fixture = JSON.parse(fixtureBytes.toString('utf8'))
assert.equal(fixture.datasetId, 'phase8-synthetic-diagnostic-v1')
const entityCategories = new Set(['uruguay_id', 'phone', 'email', 'birth_date', 'configured_id', 'address', 'person_name'])
const expectedCategories = [...new Set(fixture.cases.flatMap((item) => item.entities.map((entity) => entity.category)))].sort()
const entityCounts = Object.fromEntries(expectedCategories.map((category) => [category, { tp: 0, fp: 0, fn: 0 }]))
const overlapEntityCounts = Object.fromEntries(expectedCategories.map((category) => [category, { tp: 0, fp: 0, fn: 0 }]))
const contextualCategories = new Set(['person_name', 'student_record', 'health', 'family_relation', 'indirect_identifier'])
const contextualCounts = Object.fromEntries([...contextualCategories].map((category) => [category, { tp: 0, fp: 0, fn: 0 }]))
const actionMatrix = {}
const privacyContextLabels = ['fictional', 'real', 'ambiguous', 'no_detection']
const privacyContextConfusion = Object.fromEntries(['fictional', 'real', 'ambiguous'].map((expected) => [expected,
  Object.fromEntries(privacyContextLabels.map((observed) => [observed, 0]))]))
const caseResults = []
let contextsCorrect = 0
let contextsTotal = 0

for (const item of fixture.cases) {
  const result = await analyzeText(item.text, { context: { purpose: 'education' }, identifiers: item.identifiers })
  assert.equal(result.transmittable, false)
  const consumed = new Set()
  const overlapConsumed = new Set()
  const expectedContextSet = new Set([...item.contextCategories, ...item.entities.map((entity) => entity.category).filter((category) => contextualCategories.has(category))])
  for (const category of contextualCategories) {
    const detected = result.detections.some((detection) => detection.category === category)
    const expected = expectedContextSet.has(category)
    if (expected && detected) contextualCounts[category].tp += 1
    else if (expected) contextualCounts[category].fn += 1
    else if (detected) contextualCounts[category].fp += 1
  }
  for (const expected of item.entities) {
    const start = item.text.indexOf(expected.text)
    assert.notEqual(start, -1, `label_not_found:${item.id}`)
    const end = start + expected.text.length
    const matches = result.detections.filter((actual, index) => !consumed.has(index) && actual.category === expected.category && actual.start === start && actual.end === end)
    if (matches.length > 0) {
      entityCounts[expected.category].tp += 1
      consumed.add(result.detections.indexOf(matches[0]))
    } else entityCounts[expected.category].fn += 1

    const overlapping = result.detections
      .map((detection, index) => ({ detection, index }))
      .filter(({ detection, index }) => !overlapConsumed.has(index) && detection.category === expected.category)
      .map(({ detection, index }) => {
        const intersection = Math.max(0, Math.min(end, detection.end) - Math.max(start, detection.start))
        const union = Math.max(end, detection.end) - Math.min(start, detection.start)
        return { index, iou: union > 0 ? intersection / union : 0 }
      })
      .filter(({ iou }) => iou > 0)
      .sort((a, b) => b.iou - a.iou)
    if (overlapping.length > 0) {
      overlapEntityCounts[expected.category].tp += 1
      overlapConsumed.add(overlapping[0].index)
    } else overlapEntityCounts[expected.category].fn += 1
  }
  result.detections.forEach((actual, index) => {
    const category = entityCounts[actual.category]
    if (entityCategories.has(actual.category) && category && !consumed.has(index)) category.fp += 1
    const overlapCategory = overlapEntityCounts[actual.category]
    if (entityCategories.has(actual.category) && overlapCategory && !overlapConsumed.has(index)) overlapCategory.fp += 1
  })
  const action = result.risk?.action ?? 'block'
  actionMatrix[item.expectedAction] ??= {}
  actionMatrix[item.expectedAction][action] = (actionMatrix[item.expectedAction][action] ?? 0) + 1
  if (result.detections.length === 0) privacyContextConfusion[item.privacyContext].no_detection += 1
  else for (const detection of result.detections) privacyContextConfusion[item.privacyContext][detection.privacyContext] += 1
  if (item.subject !== 'unknown') {
    contextsTotal += 1
    const matched = result.detections.some((detection) => detection.subject === item.subject)
    if (matched) contextsCorrect += 1
  }
  caseResults.push({ id: item.id, expectedEntities: item.entities.length, detectedEntities: result.detections.length,
    detectionStatus: result.status, observedAction: action, expectedAction: item.expectedAction,
    expectedContext: { subject: item.subject, privacyContext: item.privacyContext },
    falsePositiveEntities: result.detections.filter((actual, index) => entityCategories.has(actual.category) && !consumed.has(index)).map(({ category }) => category),
    missedEntities: item.entities.filter((expected) => !result.detections.some((actual) => actual.category === expected.category && actual.start === item.text.indexOf(expected.text) && actual.end === item.text.indexOf(expected.text) + expected.text.length)).map(({ category }) => category),
    missedContextCategories: [...expectedContextSet].filter((category) => !result.detections.some((detection) => detection.category === category)),
    observedSubjects: [...new Set(result.detections.map((detection) => detection.subject))] })
}

const metricsFor = (counts) => Object.fromEntries(Object.entries(counts).map(([category, value]) => {
  const precision = value.tp + value.fp === 0 ? null : value.tp / (value.tp + value.fp)
  const recall = value.tp + value.fn === 0 ? null : value.tp / (value.tp + value.fn)
  const f1Denominator = 2 * value.tp + value.fp + value.fn
  const f1 = f1Denominator === 0 ? null : 2 * value.tp / f1Denominator
  return [category, { ...value, precision, recall, f1 }]
}))
const prefixedUruguayIdReferences = fixture.cases.flatMap((item) => item.entities)
  .filter((entity) => entity.category === 'uruguay_id' && /^(?:CI|Documento):\s*/u.test(entity.text)).length

function memorySample() {
  const memory = process.memoryUsage()
  return { rssBytes: memory.rss, heapUsedBytes: memory.heapUsed }
}

async function timeSeries(name, run, repeats = 30, warmup = 5) {
  for (let index = 0; index < warmup; index += 1) await run()
  const samples = []
  const memoryBefore = memorySample()
  for (let index = 0; index < repeats; index += 1) {
    const started = performance.now()
    await run()
    samples.push(performance.now() - started)
  }
  const memoryAfter = memorySample()
  const sorted = [...samples].sort((a, b) => a - b)
  const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]
  return { name, repeats, warmup, p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: sorted.at(-1),
    minMs: sorted[0], sampleRssBeforeBytes: memoryBefore.rssBytes, sampleRssAfterBytes: memoryAfter.rssBytes,
    sampleHeapBeforeBytes: memoryBefore.heapUsedBytes, sampleHeapAfterBytes: memoryAfter.heapUsedBytes }
}

const textSizes = [100, 2000, 10000, 20000]
const timings = []
const packageModuleUrl = new URL('../dist/index.js', import.meta.url).href
const coldProbe = spawnSync(process.execPath, ['--input-type=module', '-e', `const start = performance.now(); const shield = await import(${JSON.stringify(packageModuleUrl)}); await shield.analyzeText('Inicio del motor de prueba.', { context: { purpose: 'education' } }); process.stdout.write(JSON.stringify({ elapsedMs: performance.now() - start }));`], { encoding: 'utf8' })
assert.equal(coldProbe.status, 0, 'cold_module_import_probe_failed')
const coldModuleTiming = JSON.parse(coldProbe.stdout.trim())
const initAnalysis = await analyzeText('Inicio del motor de prueba.', { context: { purpose: 'education' } })
timings.push({ name: 'cold-module-import-plus-first-analysis', elapsedMs: coldModuleTiming.elapsedMs, includesProcessStartup: false, status: initAnalysis.status })
for (const size of textSizes) {
  const filler = 'La docente propone una actividad escolar ficticia. '
  const text = (filler.repeat(Math.ceil(size / filler.length))).slice(0, size)
  timings.push(await timeSeries(`analyzeText-${size}-chars`, () => analyzeText(text, { context: { purpose: 'education' } })))
}

const encode = (text) => new TextEncoder().encode(text)
const txtFixture = encode('Informe ficticio de aula. Contacto de práctica: demo.phase8@example.org.\n')
const csvFixtures = [
  { name: 'csv-ordinary-20-rows', text: ['Actividad,Grupo,Observación', ...Array.from({ length: 20 }, (_, i) => `Ejercicio ${i + 1},${i % 4 + 1},Resolución en equipo`)].join('\n') },
  { name: 'csv-sensitive-name-20-rows', text: ['Nombre,Actividad,Observación', ...Array.from({ length: 20 }, (_, i) => `${i === 7 ? 'Bruna Sosa' : `Estudiante ${i + 1}`},Ejercicio ${i + 1},Dato ficticio`)].join('\n') },
  { name: 'csv-school-record-block', text: 'Estudiante,Grupo,Calificación\nBruna Sosa,6.º A,8\n' },
  { name: 'csv-empty-cells', text: 'Nombre,Grupo,Observación\n,,\nParticipante,,' }
]
const csvDocumentResults = []
timings.push(await timeSeries('analyzeFile-txt', () => analyzeFile(txtFixture, { format: 'txt', sanitizationMode: 'marker', context: { purpose: 'education' } })))
for (const csv of csvFixtures) {
  const bytes = encode(csv.text)
  const sample = await analyzeFile(bytes, { format: 'csv', sanitizationMode: 'marker', context: { purpose: 'education' } })
  const outputText = sample.sanitizedBytes ? new TextDecoder().decode(sample.sanitizedBytes) : undefined
  csvDocumentResults.push({ fixture: csv.name, inputBytes: bytes.byteLength, inputRows: csv.text.split('\n').length,
    status: sample.status, errorCode: sample.error?.code ?? null, detections: sample.detections.length,
    outputAvailable: Boolean(sample.sanitizedBytes), outputBytes: sample.sanitizedBytes?.byteLength ?? null,
    witnessAbsent: outputText === undefined ? null : !outputText.includes('Bruna Sosa'),
    rowCountPreserved: outputText === undefined ? null : outputText.split('\n').length === csv.text.split('\n').length,
    transmittable: sample.transmittable })
  timings.push({ ...(await timeSeries(`analyzeFile-${csv.name}-${bytes.byteLength}-bytes`, () => analyzeFile(bytes, { format: 'csv', sanitizationMode: 'marker', context: { purpose: 'education' } }))),
    observedStatus: sample.status, errorCode: sample.error?.code ?? null, detections: sample.detections.length,
    outputBytes: sample.sanitizedBytes?.byteLength ?? null, transmittable: sample.transmittable })
}
const txtResult = await analyzeFile(txtFixture, { format: 'txt', sanitizationMode: 'marker', context: { purpose: 'education' } })
assert.equal(txtResult.transmittable, false)
assert.ok(txtResult.sanitizedBytes)
assert.equal(new TextDecoder().decode(txtResult.sanitizedBytes).includes('demo.phase8@example.org'), false)
const csvSensitive = await analyzeFile(encode(csvFixtures[1].text), { format: 'csv', sanitizationMode: 'marker', context: { purpose: 'education' } })
assert.equal(csvSensitive.transmittable, false)
const csvRecord = await analyzeFile(encode(csvFixtures[2].text), { format: 'csv', sanitizationMode: 'marker', context: { purpose: 'education' } })
assert.equal(csvRecord.status, 'blocked')
const malformed = await analyzeFile(encode('Nombre,Grupo\nBruna Sosa\n'), { format: 'csv' })
assert.equal(malformed.status, 'failed')
const oversized = await analyzeFile(new Uint8Array(20 * 1024 * 1024 + 1), { format: 'txt' })
assert.equal(oversized.error?.code, 'FILE_TOO_LARGE')

const result = {
  schemaVersion: 1,
  benchmark: 'Chispa Shield Phase 8 synthetic diagnostic',
  generatedAt: new Date().toISOString(),
  dataset: { id: fixture.datasetId, version: fixture.schemaVersion, cases: fixture.cases.length,
    sha256: createHash('sha256').update(fixtureBytes).digest('hex'), provenance: fixture.provenance,
    priorReservedEvaluationReused: false, labelsHumanReviewed: false },
  runtime: { shieldVersion: '0.1.0', node: process.version, platform: platform(), release: release(), arch: process.arch,
    cpu: cpus()[0]?.model ?? 'unknown', cpuCount: cpus().length, totalMemoryBytes: totalmem(), browser: 'not applicable to Node timings' },
  metrics: { exactSpanEntities: metricsFor(entityCounts), overlappingSpanEntities: metricsFor(overlapEntityCounts), contextualCategoryPresence: metricsFor(contextualCounts),
    privacyContextConfusion,
    subjectLabelAccuracyOnLabeledCases: { correct: contextsCorrect, total: contextsTotal, accuracy: contextsTotal ? contextsCorrect / contextsTotal : null },
    decisionConfusion: actionMatrix, cases: caseResults },
  documents: { txt: { status: txtResult.status, detections: txtResult.detections.length, sanitized: Boolean(txtResult.sanitizedBytes),
      witnessAbsentAfterOutput: !new TextDecoder().decode(txtResult.sanitizedBytes ?? new Uint8Array()).includes('demo.phase8@example.org'),
      structuralNewlinesPreserved: new TextDecoder().decode(txtResult.sanitizedBytes ?? new Uint8Array()).includes('\n'), transmittable: txtResult.transmittable },
    csv: csvDocumentResults,
    invalidCsv: { status: malformed.status, errorCode: malformed.error?.code }, oversizedText: { status: oversized.status, errorCode: oversized.error?.code } },
  performance: { methodology: 'Cold module import plus first analysis is measured in a fresh Node subprocess (process startup excluded). Warm series use 5 warmups, 30 timed repeats, monotonic performance.now. Memory is process-level before/after snapshots, not per-operation peak.', timings,
    processMemoryAtEnd: memorySample(), note: 'RSS/heap snapshots do not isolate allocations attributable to a single analysis.' },
  limitations: ['Synthetic, engineering-authored labels; no independent human review.', 'Exact span match; contextual correctness is not inferred from detector output.', 'No mobile hardware, WebKit, or browser heap measurement in this Node benchmark.', 'Metrics do not establish real-world recall or transmission approval.']
}

const outputJson = resolve(root, 'results/phase8-node-current.json')
await mkdir(dirname(outputJson), { recursive: true })
await writeFile(outputJson, `${JSON.stringify(result, null, 2)}\n`)
const summary = []
summary.push('# Fase 8 — Repetición actual del diagnóstico sintético', '', `Generado: ${result.generatedAt}`, '',
  `Dataset: ${fixture.datasetId} (${fixture.cases.length} casos, SHA-256 ${result.dataset.sha256}). Etiquetas escritas para este benchmark por ingeniería; no hubo revisión humana independiente.`, '',
  '## Detección exacta de entidades', '', '| Categoría | TP | FP | FN | Precisión | Recall | F1 |', '|---|---:|---:|---:|---:|---:|---:|')
for (const [category, metric] of Object.entries(result.metrics.exactSpanEntities)) summary.push(`| ${category} | ${metric.tp} | ${metric.fp} | ${metric.fn} | ${format(metric.precision)} | ${format(metric.recall)} | ${format(metric.f1)} |`)
summary.push('', '## Detección de spans con cualquier solapamiento', '', 'Una detección se empareja una sola vez con la referencia de su categoría si comparten al menos un carácter. Esta medida no equivale a una coincidencia exacta y puede ocultar diferencias importantes en los límites. F1 se calcula como 2×TP / (2×TP+FP+FN); se muestra N/A solo cuando el denominador es cero.', '', '| Categoría | TP | FP | FN | Precisión | Recall | F1 |', '|---|---:|---:|---:|---:|---:|---:|')
for (const [category, metric] of Object.entries(result.metrics.overlappingSpanEntities)) summary.push(`| ${category} | ${metric.tp} | ${metric.fp} | ${metric.fn} | ${format(metric.precision)} | ${format(metric.recall)} | ${format(metric.f1)} |`)
if (prefixedUruguayIdReferences > 0 && result.metrics.exactSpanEntities.uruguay_id?.tp === 0 && result.metrics.overlappingSpanEntities.uruguay_id?.tp > 0) {
  summary.push('', `La fixture etiqueta ${prefixedUruguayIdReferences} referencias de cédula incluyendo el prefijo “CI:” o “Documento:”. El detector delimita solo el identificador; por eso la coincidencia exacta no empareja esos spans, aunque el conteo por solapamiento sí lo haga. Esto señala un desacuerdo en los límites de la referencia, no que el número haya pasado inadvertido.`, '')
}
summary.push('', '## Presencia de categorías contextuales por caso', '', '| Categoría | TP | FP | FN | Precisión | Recall | F1 |', '|---|---:|---:|---:|---:|---:|---:|')
for (const [category, metric] of Object.entries(result.metrics.contextualCategoryPresence)) summary.push(`| ${category} | ${metric.tp} | ${metric.fp} | ${metric.fn} | ${format(metric.precision)} | ${format(metric.recall)} | ${format(metric.f1)} |`)
const missedCases = caseResults.filter((item) => item.missedEntities.length || item.missedContextCategories.length)
summary.push('', 'Spans sin coincidencia exacta por fixture (solo ID y categoría; puede incluir diferencias en los límites anotados):', '')
for (const item of missedCases) summary.push(`- ${item.id}: ${[...new Set([...item.missedEntities, ...item.missedContextCategories])].join(', ')}`)
const falsePositiveCases = caseResults.filter((item) => item.falsePositiveEntities.length)
summary.push('', 'Detecciones sin span de referencia exacto por fixture (solo ID y categoría; no equivale necesariamente a contenido extra detectado):', '')
for (const item of falsePositiveCases) summary.push(`- ${item.id}: ${[...new Set(item.falsePositiveEntities)].join(', ')}`)
summary.push('', '## Decisión de política', '', '| Acción esperada | Acción observada | Casos |', '|---|---|---:|')
for (const [expected, observations] of Object.entries(actionMatrix)) for (const [observed, count] of Object.entries(observations)) summary.push(`| ${expected} | ${observed} | ${count} |`)
const warnAllowed = actionMatrix.warn?.allow ?? 0
if (warnAllowed > 0) summary.push('', `${warnAllowed} casos etiquetados para una acción \`warn\` recibieron \`allow\`. La política predeterminada no asigna \`warn\`; esa acción requiere una regla personalizada y no está configurada para las categorías con acción mínima de bloqueo o sanitización. Este resultado documenta una diferencia entre la etiqueta del fixture y la política predeterminada, no una alerta que el motor haya emitido.`, '')
summary.push('', `Presencia del sujeto esperado entre las detecciones de casos etiquetados: ${contextsCorrect}/${contextsTotal} (${format(result.metrics.subjectLabelAccuracyOnLabeledCases.accuracy)}). Esto no es exactitud multicategoría: solo comprueba si aparece al menos una detección con el sujeto esperado.`, '',
  'Asignación de contexto de privacidad en las detecciones emitidas (cada fila es el contexto sintético esperado; las columnas son valores por detección, no clasificación del documento):', '',
  '| Contexto sintético | fictional | real | ambiguous | sin detección |', '|---|---:|---:|---:|---:|')
for (const [expected, observations] of Object.entries(privacyContextConfusion)) summary.push(`| ${expected} | ${observations.fictional} | ${observations.real} | ${observations.ambiguous} | ${observations.no_detection} |`)
const missedBlocks = caseResults.filter((item) => item.expectedAction === 'block' && item.observedAction !== 'block')
const missedSanitizations = caseResults.filter((item) => item.expectedAction === 'sanitize' && item.observedAction === 'allow')
summary.push('', `La política permitió ${missedBlocks.length} de ${caseResults.filter((item) => item.expectedAction === 'block').length} casos que la fixture etiquetó para bloqueo; permitió sin sanitizar ${missedSanitizations.length} casos etiquetados para sanitización. IDs y categorías: ${[...missedBlocks, ...missedSanitizations].map((item) => `${item.id} (${item.expectedAction}→${item.observedAction})`).join(', ') || 'ninguno'}. Etiquetas de ingeniería, no revisión humana.`, '',
  '## Documentos', '', `- TXT: ${txtResult.status}; el testigo de correo desapareció del resultado: ${result.documents.txt.witnessAbsentAfterOutput}; conserva salto de línea: ${result.documents.txt.structuralNewlinesPreserved}.`,
  `- CSV de boletín: ${csvRecord.status} (${csvRecord.error?.code ?? 'sin código'}); no genera archivo para compartir.`,
  `- CSV malformado: ${malformed.status} (${malformed.error?.code}).`, `- TXT sobre el límite: ${oversized.status} (${oversized.error?.code}).`,
  '- Los estados completos por fixture CSV y las latencias están en `phase8-node-current.json`.', '', '## Rendimiento', '', '| Operación | n | p50 ms | p95 ms | máximo ms |', '|---|---:|---:|---:|---:|')
for (const timing of timings) if (timing.repeats) summary.push(`| ${timing.name} | ${timing.repeats} | ${decimal(timing.p50Ms, 3)} | ${decimal(timing.p95Ms, 3)} | ${decimal(timing.maxMs, 3)} |`)
summary.push('', `Importación fría del módulo + primer análisis (sin contar arranque del proceso): ${decimal(timings[0].elapsedMs, 3)} ms. Entorno: ${process.version}, ${platform()} ${process.arch}, ${cpus()[0]?.model ?? 'CPU desconocida'} (${cpus().length} CPU lógicas).`,
  'RSS/heap son muestras del proceso antes/después, no pico por operación. Las latencias corresponden a esta ejecución y pueden variar con la carga; no son una comparación controlada ni una medición móvil.', '',
  '## Alcance y advertencias', '', '- Esto es un diagnóstico nuevo y reproducible, pero no una evaluación humana independiente ni una certificación de cobertura.',
  '- Detección de spans, contexto y decisión de política se informan por separado. Coincidencia de entidad requiere categoría y límites exactos.',
  '- TXT/CSV aquí son fixtures sintéticos directos del paquete. PDF se reporta aparte desde los harnesses locales de navegador; los bloqueos por política/incertidumbre no son fallos técnicos.',
  '- `transmittable` sigue siendo `false`; estos resultados no autorizan transmisiones ni cambian `validated: false`.', '',
  'Esta repetición mide el código actual con los mismos 35 casos. Reproducir: `npm run benchmark:node`. JSON: [phase8-node-current.json](./results/phase8-node-current.json).', '')
await writeFile(resolve(root, 'PHASE8_CURRENT_REPORT.md'), summary.join('\n'))
process.stdout.write(`${JSON.stringify({ outputJson, report: resolve(root, 'PHASE8_CURRENT_REPORT.md'), dataset: result.dataset, entities: result.metrics.exactSpanEntities,
  contextual: result.metrics.contextualCategoryPresence, decisionConfusion: actionMatrix, timings: timings.map(({ name, repeats, p50Ms, p95Ms, maxMs, elapsedMs }) => ({ name, repeats, p50Ms, p95Ms, maxMs, elapsedMs })), csvRecord: { status: csvRecord.status, errorCode: csvRecord.error?.code }, malformed: malformed.error?.code }, null, 2)}\n`)

function format(value) { return value === null ? 'N/A' : `${decimal(value * 100, 1)} %` }
function decimal(value, digits) { return value.toFixed(digits).replace('.', ',') }
