import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { analyzeText, createPolicy, sanitize } from '../../dist/index.js'
import { actionFor } from '../../dist/policy.js'
import { trainScratchClassifier, predictScratch, chooseThresholdByFalsePositiveCap, labelAxes } from './model-scratch.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const generated = resolve(root, 'training/context-sprint/generated')
const resultsRoot = resolve(root, 'training/context-sprint/results')
const phase = process.argv[2] ?? 'development'
const privateEvaluationRoot = process.env.CHISPA_SHIELD_PRIVATE_EVAL_DIR ?? resolve(homedir(), '.local/share/chispa-shield/context-sprint-v1')
const finalFile = process.env.CHISPA_SHIELD_FINAL_SET ?? resolve(privateEvaluationRoot, 'sealed-final.jsonl')
const finalUsed = resolve(privateEvaluationRoot, '.final-evaluation-consumed')
const expectedFinalHash = (await readFile(resolve(generated, 'sealed-final.sha256'), 'utf8')).trim().split(/\s+/u)[0]
const baselineCommitSha = '2f101ed91f5f1192f7a590e699db4555ec028a1a'
const runGit = promisify(execFile)
let candidateCommit = null
let finalPayload = null
let baselineModule = null

if (!['development', 'final'].includes(phase)) throw new Error('Usage: context-sprint-evaluate.mjs development|final')
if (phase === 'final') {
  const requestedCommit = process.argv.find((argument) => argument.startsWith('--candidate-sha='))?.slice('--candidate-sha='.length)
  if (!/^[a-f0-9]{40}$/u.test(requestedCommit ?? '')) throw new Error('Pass --candidate-sha=<40-character frozen commit SHA>.')
  candidateCommit = (await runGit('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim()
  if (candidateCommit !== requestedCommit) throw new Error('Candidate commit does not match HEAD; freeze and verify the candidate before final evaluation.')
  await access(finalFile)
  finalPayload = await readFile(finalFile, 'utf8')
  assert.equal(createHash('sha256').update(finalPayload).digest('hex'), expectedFinalHash, 'Reserved final-set hash changed')
  const baselineModulePath = process.argv.find((argument) => argument.startsWith('--baseline-module='))?.slice('--baseline-module='.length)
  if (!baselineModulePath) throw new Error('Pass --baseline-module=<absolute path to the PR #5 built entrypoint> for the one-time baseline comparison.')
  baselineModule = await import(pathToFileURL(resolve(baselineModulePath)).href)
  assert.equal(typeof baselineModule.analyzeText, 'function', 'Baseline module must export analyzeText')
  await mkdir(privateEvaluationRoot, { recursive: true })
  await writeFile(finalUsed, `${new Date().toISOString()} attempted candidate=${candidateCommit} dataset=${expectedFinalHash}\n`, { flag: 'wx' })
}

const files = phase === 'development' ? ['train.jsonl', 'development.jsonl', 'validation.jsonl'] : ['train.jsonl', 'development.jsonl', 'validation.jsonl', 'sealed-final.jsonl']
const rowsBySplit = new Map()
const artifactMetadata = {}
for (const file of files) {
  const payload = file === 'sealed-final.jsonl' ? finalPayload : await readFile(resolve(generated, file), 'utf8')
  if (file === 'sealed-final.jsonl') assert.equal(createHash('sha256').update(payload).digest('hex'), expectedFinalHash, 'Reserved final-set hash changed')
  const rows = payload.trim().split('\n').map((line) => JSON.parse(line))
  const split = file.replace('.jsonl', '')
  rowsBySplit.set(split, rows)
  artifactMetadata[split] = { count: rows.length, sha256: createHash('sha256').update(payload).digest('hex') }
}

const count = () => ({ tp: 0, fp: 0, fn: 0, tn: 0 })
const addMetrics = (counts) => ({ ...counts,
  precision: counts.tp + counts.fp ? counts.tp / (counts.tp + counts.fp) : null,
  recall: counts.tp + counts.fn ? counts.tp / (counts.tp + counts.fn) : null,
  f1: 2 * counts.tp + counts.fp + counts.fn ? 2 * counts.tp / (2 * counts.tp + counts.fp + counts.fn) : null
})
const oneToOneMatches = (expected, predicted, exactOnly) => {
  const candidates = []
  for (let expectedIndex = 0; expectedIndex < expected.length; expectedIndex += 1) {
    const truth = expected[expectedIndex]
    for (let predictedIndex = 0; predictedIndex < predicted.length; predictedIndex += 1) {
      const guess = predicted[predictedIndex]
      if (truth.category !== guess.category) continue
      const intersection = Math.max(0, Math.min(truth.end, guess.end) - Math.max(truth.start, guess.start))
      if (!intersection || (exactOnly && (truth.start !== guess.start || truth.end !== guess.end))) continue
      const union = Math.max(truth.end, guess.end) - Math.min(truth.start, guess.start)
      candidates.push({ expectedIndex, predictedIndex, overlap: intersection / union })
    }
  }
  candidates.sort((a, b) => b.overlap - a.overlap)
  const usedExpected = new Set()
  const usedPredicted = new Set()
  const matches = []
  for (const candidate of candidates) {
    if (usedExpected.has(candidate.expectedIndex) || usedPredicted.has(candidate.predictedIndex)) continue
    usedExpected.add(candidate.expectedIndex); usedPredicted.add(candidate.predictedIndex); matches.push(candidate)
  }
  return { matches, usedExpected, usedPredicted }
}
const categoryToInformationType = {
  person_name: 'person_name', uruguay_id: 'direct_identifier', email: 'direct_identifier', phone: 'direct_identifier',
  health: 'medical_psychopedagogical', student_record: 'grade_linked', family_relation: 'family_relationship', indirect_identifier: 'indirect_identifier'
}
const informationTypes = ['person_name','direct_identifier','medical_psychopedagogical','grade_linked','family_relationship','indirect_identifier']

function makeScratchPredictor(train, development) {
  const started = performance.now()
  const scratch = trainScratchClassifier(train)
  const thresholds = Object.fromEntries(Object.entries(labelAxes).flatMap(([axis, labels]) => labels.map((label) => {
    try { return [`${axis}.${label}`, chooseThresholdByFalsePositiveCap(development, scratch, axis, label, { cap: .05, innocuous: (row) => row.informationTypes.includes('none') }).threshold] }
    catch { return [`${axis}.${label}`, 1] }
  })))
  const predict = async (row) => {
    const outputs = predictScratch(scratch, row.text)
    const informationLabels = ['person_name','medical_psychopedagogical','grade_linked','family_relationship','indirect_identifier']
    const predictedInformationTypes = informationLabels.filter((label) => (outputs.informationTypes[label] ?? 0) > (thresholds[`informationTypes.${label}`] ?? .5))
    if ((outputs.informationTypes.direct_identifier ?? 0) > (thresholds['informationTypes.direct_identifier'] ?? .5)) predictedInformationTypes.push('direct_identifier')
    const criticalLabels = ['medical_psychopedagogical','grade_linked','indirect_identifier']
    const isCritical = criticalLabels.some((label) => (outputs.informationTypes[label] ?? 0) > (thresholds[`informationTypes.${label}`] ?? 1))
    return { detections: [], contextInformationTypes: predictedInformationTypes, spansAvailable: false, risk: { action: isCritical ? 'block' : predictedInformationTypes.length ? 'sanitize' : 'allow' }, outputs }
  }
  return { predict, modelSizeBytes: Buffer.byteLength(JSON.stringify(scratch)), thresholds, trainAndCalibrationMilliseconds: performance.now() - started }
}

async function evaluateRows(rows, predict, { runSanitizerApi = true } = {}) {
  const entityMetrics = new Map()
  const contextMetrics = new Map()
  const action = new Map()
  let clearlyInnocuous = 0
  let falseBlocks = 0
  let criticalExpected = 0
  let criticalMisses = 0
  let sensitiveCases = 0
  let pipelineProtected = 0
  let pipelineLeaks = 0
  let sanitizerApiCases = 0
  let sanitizerApiProtected = 0
  let sanitizerApiLeaks = 0
  const sanitizerApiOutcomes = {}
  let detectionsTotal = 0
  let predictedSpanMetricsUnavailable = false
  let elapsed = []
  const heapAtStart = process.memoryUsage().heapUsed
  let heapPeak = heapAtStart
  const errors = []

  for (const row of rows) {
    let predicted
    for (let repetition = 0; repetition < 5; repetition += 1) {
      const start = performance.now()
      const measured = await predict(row)
      elapsed.push(performance.now() - start)
      heapPeak = Math.max(heapPeak, process.memoryUsage().heapUsed)
      if (repetition === 0) predicted = measured
    }
    predictedSpanMetricsUnavailable ||= predicted.spansAvailable === false
    detectionsTotal += predicted.detections.length
    const spansByCategory = new Map()
    const expectedByCategory = new Map()
    for (const span of row.spans) {
      const list = expectedByCategory.get(span.category) ?? []; list.push(span); expectedByCategory.set(span.category, list)
    }
    for (const detection of predicted.detections.filter((item) => ['person_name','uruguay_id','email','phone'].includes(item.category))) {
      const list = spansByCategory.get(detection.category) ?? []; list.push(detection); spansByCategory.set(detection.category, list)
    }
    const allCategories = new Set([...expectedByCategory.keys(), ...spansByCategory.keys()])
    if (predicted.spansAvailable !== false) for (const category of allCategories) {
      const expected = expectedByCategory.get(category) ?? []
      const detections = spansByCategory.get(category) ?? []
      const overlap = oneToOneMatches(expected, detections, false)
      const exact = oneToOneMatches(expected, detections, true)
      const metrics = entityMetrics.get(category) ?? { spans: count(), exact: count(), exactIoU: [], overlapIoU: [] }
      metrics.spans.tp += overlap.matches.length
      metrics.spans.fn += expected.length - overlap.matches.length
      metrics.spans.fp += detections.length - overlap.matches.length
      metrics.exact.tp += exact.matches.length
      metrics.exact.fn += expected.length - exact.matches.length
      metrics.exact.fp += detections.length - exact.matches.length
      metrics.overlapIoU.push(...overlap.matches.map((match) => match.overlap))
      metrics.exactIoU.push(...exact.matches.map((match) => match.overlap))
      entityMetrics.set(category, metrics)
    }
    const expectedContext = new Set([...row.contextCategories, ...row.spans.map((span) => span.category)].map((category) => categoryToInformationType[category]).filter(Boolean))
    const detectedContext = new Set(predicted.contextInformationTypes ?? predicted.detections.map((item) => categoryToInformationType[item.category]).filter(Boolean))
    for (const category of informationTypes) {
      const counts = contextMetrics.get(category) ?? count()
      const actual = expectedContext.has(category); const guess = detectedContext.has(category)
      if (actual && guess) counts.tp += 1
      else if (actual) counts.fn += 1
      else if (guess) counts.fp += 1
      else counts.tn += 1
      contextMetrics.set(category, counts)
    }
    const observedAction = predicted.risk?.action ?? 'block'
    const pair = `${row.expectedAction}->${observedAction}`
    action.set(pair, (action.get(pair) ?? 0) + 1)
    if (row.expectedAction === 'block') {
      criticalExpected += 1
      if (observedAction !== 'block') criticalMisses += 1
    }
    if (row.informationTypes.includes('none')) {
      clearlyInnocuous += 1
      if (observedAction === 'block') falseBlocks += 1
    }
    const isSensitive = row.expectedAction === 'sanitize' || row.expectedAction === 'block'
    if (isSensitive && predicted.spansAvailable === false) {
      // Un clasificador sin offsets no puede evaluar eliminación de fragmentos.
      continue
    }
    if (isSensitive) {
      sensitiveCases += 1
      let pipelineSafe
      if (row.expectedAction === 'block') {
        pipelineSafe = observedAction === 'block'
      } else {
        const spanDetections = predicted.detections.filter((item) => ['person_name','uruguay_id','email','phone'].includes(item.category))
        const matches = oneToOneMatches(row.spans, spanDetections, false)
        pipelineSafe = row.spans.every((_, index) => {
          const match = matches.matches.find((candidate) => candidate.expectedIndex === index)
          const detection = match ? spanDetections[match.predictedIndex] : undefined
          return detection !== undefined && actionFor(detection, createPolicy()) !== 'allow'
        })
      }
      if (pipelineSafe) pipelineProtected += 1
      else { pipelineLeaks += 1; errors.push({ id: row.id, issue: 'critical content was not blocked or a labelled span was not recognized for redaction' }) }

      if (runSanitizerApi) {
        sanitizerApiCases += 1
        const sanitized = await sanitize(row.text, predicted.detections, createPolicy(), { mode: 'remove' })
        const outcome = `${row.expectedAction}->${sanitized.status}`
        sanitizerApiOutcomes[outcome] = (sanitizerApiOutcomes[outcome] ?? 0) + 1
        const apiSafe = row.expectedAction === 'block'
          ? sanitized.status === 'blocked'
          : sanitized.status === 'blocked' || (sanitized.status === 'sanitized' && row.spans.every((span) => !sanitized.text?.includes(span.text)))
        if (apiSafe) sanitizerApiProtected += 1
        else { sanitizerApiLeaks += 1; errors.push({ id: row.id, issue: 'sanitizer API returned non-blocked output with an expected sensitive span remaining' }) }
      }
    }
  }
  const contexts = Object.fromEntries([...contextMetrics].map(([category, counts]) => [category, addMetrics(counts)]))
  const spans = Object.fromEntries([...entityMetrics].map(([category, metrics]) => [category, {
    overlap: addMetrics(metrics.spans), exact: addMetrics(metrics.exact),
    meanOverlapIoU: metrics.overlapIoU.length ? metrics.overlapIoU.reduce((a,b) => a+b, 0) / metrics.overlapIoU.length : null,
    meanExactIoU: metrics.exactIoU.length ? metrics.exactIoU.reduce((a,b) => a+b, 0) / metrics.exactIoU.length : null
  }]))
  elapsed.sort((a,b)=>a-b)
  const percentile = (p) => elapsed[Math.min(elapsed.length-1, Math.ceil(elapsed.length * p)-1)] ?? null
  return { cases: rows.length, entitySpans: predictedSpanMetricsUnavailable ? null : spans, spanMetricsStatus: predictedSpanMetricsUnavailable ? 'not measurable: candidate emits no offsets' : 'measured for name and direct-identifier spans only; contextual span truth was not separately annotated', contextDocumentLabels: contexts, policyConfusion: Object.fromEntries(action), clearlyInnocuous: { count: clearlyInnocuous, falseBlocks, falseBlockRate: clearlyInnocuous ? falseBlocks/clearlyInnocuous : null }, criticalExpectedBlocks: criticalExpected, criticalBlockMisses: criticalMisses, detectorPolicyRedaction: { measurableCases: predictedSpanMetricsUnavailable ? 0 : sensitiveCases, notMeasurable: predictedSpanMetricsUnavailable ? rows.filter((row) => row.expectedAction === 'sanitize' || row.expectedAction === 'block').length : 0, protected: pipelineProtected, leaks: pipelineLeaks, rate: sensitiveCases && !predictedSpanMetricsUnavailable ? pipelineProtected/sensitiveCases : null, method: 'Requires critical rows to block and sanitizable rows to have every labelled span recognized with a non-allow action; compares detector and policy without post-sanitization reanalysis.' }, sanitizerApi: { measurableCases: runSanitizerApi ? sanitizerApiCases : 0, protected: runSanitizerApi ? sanitizerApiProtected : 0, leaks: runSanitizerApi ? sanitizerApiLeaks : 0, outcomes: runSanitizerApi ? sanitizerApiOutcomes : {}, rate: runSanitizerApi && sanitizerApiCases ? sanitizerApiProtected/sanitizerApiCases : null, status: runSanitizerApi ? 'measured with current public sanitize API' : 'not comparable: public sanitize API is hard-wired to current analyzeText and cannot run against this baseline detector' }, runtime: { measuredCalls: elapsed.length, repetitionsPerCase: 5, p50Milliseconds: percentile(.50), p95Milliseconds: percentile(.95), detectionsPerCase: detectionsTotal/rows.length, heapStartBytes: heapAtStart, heapPeakObservedBytes: heapPeak, heapDeltaBytes: heapPeak - heapAtStart, memoryMethod: 'Node process heap snapshots during sequential synthetic-case loop; approximate process-local diagnostic, not an isolated peak-memory profiler' }, examplesOfFailures: errors.slice(0,20) }
}

const result = { dataset: { version: 'context-sprint-v1', phase, provenance: 'synthetic labels generated by the project script; not independently human reviewed', reservedFinalHash: expectedFinalHash, artifacts: artifactMetadata }, candidateCommit, candidates: {} }
if (phase === 'development') {
  candidateCommit = (await runGit('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim()
  result.candidateCommit = candidateCommit
  const train = rowsBySplit.get('train')
  const development = rowsBySplit.get('development')
  const validation = rowsBySplit.get('validation')
  result.splitCounts = { train: train.length, development: development.length, validation: validation.length }
  const baselineModulePath = process.argv.find((argument) => argument.startsWith('--baseline-module='))?.slice('--baseline-module='.length)
  if (baselineModulePath) {
    const baselineModule = await import(pathToFileURL(resolve(baselineModulePath)).href)
    assert.equal(typeof baselineModule.analyzeText, 'function', 'Baseline module must export analyzeText')
    result.baselineCommit = (await runGit('git', ['rev-parse', baselineCommitSha], { cwd: root })).stdout.trim()
    const baselineDevelopment = await evaluateRows(development, async (row) => baselineModule.analyzeText(row.text), { runSanitizerApi: false })
    result.candidates.pr5DeterministicBaseline = await evaluateRows(validation, async (row) => baselineModule.analyzeText(row.text), { runSanitizerApi: false })
    await writeFile(resolve(resultsRoot, 'baseline-comparison.json'), `${JSON.stringify({ dataset: result.dataset, baselineCommit: result.baselineCommit, developmentSha256: createHash('sha256').update(await readFile(resolve(generated, 'development.jsonl'))).digest('hex'), validationSha256: createHash('sha256').update(await readFile(resolve(generated, 'validation.jsonl'))).digest('hex'), development: baselineDevelopment, validation: result.candidates.pr5DeterministicBaseline }, null, 2)}\n`)
    result.developmentDiagnostics = { pr5DeterministicBaseline: baselineDevelopment }
  } else {
    const frozenBaseline = JSON.parse(await readFile(resolve(resultsRoot, 'baseline-comparison.json'), 'utf8'))
    result.baselineCommit = frozenBaseline.baselineCommit
    result.candidates.pr5DeterministicBaseline = frozenBaseline.validation
    result.developmentDiagnostics = { pr5DeterministicBaseline: frozenBaseline.development }
  }
  const baselinePredict = async (row) => analyzeText(row.text)
  result.developmentDiagnostics.deterministicCandidate = await evaluateRows(development, baselinePredict)
  result.candidates.deterministicCandidate = await evaluateRows(validation, baselinePredict)

  const scratchModel = makeScratchPredictor(train, development)
  result.developmentDiagnostics.scratchClassifier = await evaluateRows(development, scratchModel.predict, { runSanitizerApi: false })
  result.candidates.scratchClassifier = await evaluateRows(validation, scratchModel.predict, { runSanitizerApi: false })
  result.candidates.scratchClassifier.note = 'Classification-only diagnostic. It has no span output and is not an eligible sanitizer or runtime integration.'
  result.candidates.scratchClassifier.modelSizeBytes = scratchModel.modelSizeBytes
  result.candidates.scratchClassifier.trainAndCalibrationMilliseconds = scratchModel.trainAndCalibrationMilliseconds
  result.candidates.scratchClassifier.thresholdSelection = { source: 'development split only', falsePositiveCap: .05, thresholds: scratchModel.thresholds }
} else {
  const rows = rowsBySplit.get('sealed-final')
  const otherRows = ['train', 'development', 'validation'].flatMap((split) => rowsBySplit.get(split))
  const normalizedText = (value) => value.normalize('NFKC').toLocaleLowerCase('es-UY').replace(/\s+/gu, ' ').trim()
  const templateSignature = (row) => {
    let skeleton = row.text
    for (const span of [...row.spans].sort((left, right) => right.start - left.start)) skeleton = `${skeleton.slice(0, span.start)}{${span.category}}${skeleton.slice(span.end)}`
    return normalizedText(skeleton)
  }
  const namedPlaces = (value) => [...value.matchAll(/\b(?:escuela|liceo|colegio|anexo|paraje|colonia|barrio|ruta|avenida|calle|localidad|pueblo|pasaje)\s+(?:de\s+|del\s+|de la\s+)?[\p{Lu}][\p{L}'’-]*(?:\s+[\p{Lu}][\p{L}'’-]*){0,2}/gu)].map((match) => normalizedText(match[0]))
  const otherTexts = new Set(otherRows.map((row) => normalizedText(row.text)))
  const otherFamilies = new Set(otherRows.map(templateSignature))
  const otherPeople = new Set(otherRows.flatMap((row) => row.spans.filter((span) => span.category === 'person_name').map((span) => normalizedText(span.text))))
  const otherPlaces = new Set(otherRows.flatMap((row) => namedPlaces(row.text)))
  const overlaps = {
    exactTexts: rows.filter((row) => otherTexts.has(normalizedText(row.text))).length,
    templateFamilies: rows.filter((row) => otherFamilies.has(templateSignature(row))).length,
    personNames: rows.flatMap((row) => row.spans.filter((span) => span.category === 'person_name')).filter((span) => otherPeople.has(normalizedText(span.text))).length,
    namedPlaces: rows.flatMap((row) => namedPlaces(row.text)).filter((place) => otherPlaces.has(place)).length
  }
  result.finalSplitLeakageAudit = { comparedAgainst: { train: rowsBySplit.get('train').length, development: rowsBySplit.get('development').length, validation: rowsBySplit.get('validation').length }, overlaps, passed: Object.values(overlaps).every((count) => count === 0), method: 'Exact normalized text, template skeleton after replacing annotated spans, repeated person-name spans and place names following common location terms; heuristic synthetic-data leakage audit.' }
  assert.equal(result.finalSplitLeakageAudit.passed, true, 'Reserved final data overlaps development families or entities; final metrics were not computed.')
  result.baselineCommit = (await runGit('git', ['rev-parse', baselineCommitSha], { cwd: root })).stdout.trim()
  result.candidates.pr5DeterministicBaseline = await evaluateRows(rows, async (row) => baselineModule.analyzeText(row.text), { runSanitizerApi: false })
  result.candidates.deterministicCandidate = await evaluateRows(rows, async (row) => analyzeText(row.text))
  const scratchModel = makeScratchPredictor(rowsBySplit.get('train'), rowsBySplit.get('development'))
  result.candidates.scratchClassifier = await evaluateRows(rows, scratchModel.predict, { runSanitizerApi: false })
  result.candidates.scratchClassifier.note = 'Classification-only diagnostic trained on train and threshold-selected on development; no spans and not an eligible sanitizer or runtime integration.'
  result.candidates.scratchClassifier.modelSizeBytes = scratchModel.modelSizeBytes
  result.candidates.scratchClassifier.trainAndCalibrationMilliseconds = scratchModel.trainAndCalibrationMilliseconds
  result.candidates.scratchClassifier.thresholdSelection = { source: 'development split only', falsePositiveCap: .05, thresholds: scratchModel.thresholds }
  await writeFile(finalUsed, `${new Date().toISOString()} consumed candidate=${candidateCommit} dataset=${expectedFinalHash}\n`, { flag: 'w' })
  result.finalSetConsumed = true
}

await mkdir(resultsRoot, { recursive: true })
result.evaluationSplit = phase === 'development' ? 'validation' : 'sealed-final'
const output = resolve(resultsRoot, phase === 'development' ? 'development-current.json' : 'sealed-final-result.json')
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ phase, evaluationSplit: result.evaluationSplit, output, splitCounts: result.splitCounts, candidates: Object.fromEntries(Object.entries(result.candidates).map(([key, value]) => [key, { criticalBlockMisses: value.criticalBlockMisses, clearlyInnocuous: value.clearlyInnocuous, detectorPolicyRedaction: value.detectorPolicyRedaction, sanitizerApi: value.sanitizerApi }])) }, null, 2)}\n`)
