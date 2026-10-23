import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const informationLabels = [
  'direct_identifier', 'person_name', 'grade_linked',
  'medical_psychopedagogical', 'family_relationship',
  'indirect_identifier', 'address', 'none'
]
const contextLabels = ['fictional', 'real-synthetic', 'ambiguous']
const subjectLabels = ['student', 'teacher', 'family_member', 'public_historical', 'third_party', 'unknown', 'none']

export const labelAxes = {
  informationTypes: informationLabels,
  privacyContext: contextLabels,
  subject: subjectLabels
}

function features(text) {
  const normalized = text.normalize('NFKC').toLocaleLowerCase('es-UY').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const words = normalized.split(/\s+/u).filter(Boolean)
  const result = new Set()
  for (const word of words) result.add(`w:${word}`)
  for (let i = 0; i < words.length - 1; i += 1) result.add(`b:${words[i]} ${words[i + 1]}`)
  return result
}

function targetsFor(row, axis) {
  const value = row[axis]
  return new Set(Array.isArray(value) ? value : [value])
}

function trainHead(rows, axis, labels) {
  const counts = new Map()
  const labelCounts = new Map(labels.map((label) => [label, 0]))
  const totalFeatures = new Map(labels.map((label) => [label, new Map()]))

  for (const row of rows) {
    const present = targetsFor(row, axis)
    const rowFeatures = features(row.text)
    for (const label of labels) {
      if (!present.has(label)) continue
      labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1)
      const countsForLabel = totalFeatures.get(label)
      for (const feature of rowFeatures) countsForLabel.set(feature, (countsForLabel.get(feature) ?? 0) + 1)
    }
    for (const feature of rowFeatures) counts.set(feature, (counts.get(feature) ?? 0) + 1)
  }

  return Object.fromEntries(labels.filter((label) => (labelCounts.get(label) ?? 0) > 0).map((label) => {
    const positive = labelCounts.get(label) ?? 0
    const negative = rows.length - positive
    const featureCounts = totalFeatures.get(label)
    const vocabularySize = Math.max(1, counts.size)
    const logPrior = Math.log((positive + 1) / (rows.length + 2)) - Math.log((negative + 1) / (rows.length + 2))
    const weights = {}
    for (const feature of counts.keys()) {
      const present = featureCounts.get(feature) ?? 0
      const absent = Math.max(0, positive - present)
      const total = counts.get(feature) ?? 0
      const otherPresent = Math.max(0, total - present)
      const otherAbsent = Math.max(0, negative - otherPresent)
      const logPresentRatio = Math.log((present + 1) / (positive + 2)) - Math.log((otherPresent + 1) / (negative + 2))
      const logAbsentRatio = Math.log((absent + 1) / (positive + 2)) - Math.log((otherAbsent + 1) / (negative + 2))
      weights[feature] = logPresentRatio - logAbsentRatio
    }
    return [label, { logPrior, vocabularySize, weights }]
  }))
}

export function trainScratchClassifier(rows) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.some((row) => typeof row.text !== 'string')) {
    throw new TypeError('Training rows must contain text.')
  }
  return {
    schemaVersion: 1,
    algorithm: 'multilabel-bernoulli-naive-bayes-word-bigram',
    axes: Object.fromEntries(Object.entries(labelAxes).map(([axis, labels]) => [axis, trainHead(rows, axis, labels)]))
  }
}

export function predictScratch(model, text) {
  if (!model || model.schemaVersion !== 1 || typeof text !== 'string') throw new TypeError('Invalid model or input.')
  const rowFeatures = features(text)
  const predictions = {}
  for (const [axis, head] of Object.entries(model.axes)) {
    const axisPredictions = {}
    for (const [label, params] of Object.entries(head)) {
      let score = params.logPrior
      for (const feature of rowFeatures) score += params.weights[feature] ?? 0
      axisPredictions[label] = 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, score))))
    }
    predictions[axis] = axisPredictions
  }
  return predictions
}

export function chooseThresholdByFalsePositiveCap(rows, model, axis, label, { cap = 0.05, innocuous = (row) => row.informationTypes?.includes('none') } = {}) {
  if (!Number.isFinite(cap) || cap < 0 || cap > 1) throw new RangeError('False-positive cap must be between zero and one.')
  const negativeScores = []
  const positiveScores = []
  const allScores = new Set()
  for (const row of rows) {
    const score = predictScratch(model, row.text)[axis][label] ?? 0
    allScores.add(score)
    if (innocuous(row)) negativeScores.push(score)
    if (targetsFor(row, axis).has(label)) positiveScores.push(score)
  }
  if (negativeScores.length === 0 || positiveScores.length === 0) throw new Error('Threshold selection needs positive and clearly innocuous validation rows.')
  negativeScores.sort((a, b) => a - b)
  positiveScores.sort((a, b) => a - b)
  const countAbove = (scores, threshold) => {
    let low = 0
    let high = scores.length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (scores[middle] <= threshold) low = middle + 1
      else high = middle
    }
    return scores.length - low
  }
  let best = { threshold: 1, recall: 0, falsePositiveRate: 0, tp: 0, fn: positiveScores.length, fp: 0, tn: negativeScores.length }
  for (const threshold of allScores) {
    const tp = countAbove(positiveScores, threshold)
    const fp = countAbove(negativeScores, threshold)
    const falsePositiveRate = fp / negativeScores.length
    const recall = tp / positiveScores.length
    if (falsePositiveRate <= cap && (recall > best.recall || (recall === best.recall && threshold > best.threshold))) {
      best = { threshold, recall, falsePositiveRate, tp, fn: positiveScores.length - tp, fp, tn: negativeScores.length - fp }
    }
  }
  return { ...best, positives: positiveScores.length, innocuous: negativeScores.length, falsePositiveCap: cap, selectionData: 'validation; exploratory and selection-biased' }
}

function readJsonl(path) {
  return readFile(path, 'utf8').then((content) => content.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)))
}

function scoreAxis(rows, axis, labels, model, thresholds = {}) {
  const perLabel = Object.fromEntries(labels.map((label) => [label, { tp: 0, fp: 0, fn: 0, tn: 0 }]))
  for (const row of rows) {
    const actual = targetsFor(row, axis)
    const predicted = predictScratch(model, row.text)[axis]
    for (const label of labels) {
      const positive = actual.has(label)
      const selected = (predicted[label] ?? 0) > (thresholds[label] ?? 0.5)
      const counts = perLabel[label]
      if (positive && selected) counts.tp += 1
      else if (positive) counts.fn += 1
      else if (selected) counts.fp += 1
      else counts.tn += 1
    }
  }
  return Object.fromEntries(Object.entries(perLabel).map(([label, counts]) => [label, {
    ...counts,
    trainingSupported: Object.hasOwn(model.axes[axis], label),
    precision: counts.tp + counts.fp === 0 ? null : counts.tp / (counts.tp + counts.fp),
    recall: counts.tp + counts.fn === 0 ? null : counts.tp / (counts.tp + counts.fn)
  }]))
}

export function combineDetections(deterministic, contextual) {
  const deterministicSet = new Set(deterministic)
  return [...deterministic, ...contextual.filter((detection) => !deterministicSet.has(detection))]
}

export function requireContextualModel(model, contextualRequired) {
  if (contextualRequired && !model) {
    return { available: false, blocked: true, error: { code: 'CONTEXTUAL_UNAVAILABLE' } }
  }
  return { available: Boolean(model), blocked: false }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = new URL('../generated/', import.meta.url)
  const train = await readJsonl(new URL('train.jsonl', root))
  const validation = await readJsonl(new URL('validation.jsonl', root))
  const model = trainScratchClassifier(train)
  const selectedThresholds = Object.fromEntries(Object.entries(labelAxes).flatMap(([axis, labels]) => labels.map((label) => {
    try { return [`${axis}.${label}`, chooseThresholdByFalsePositiveCap(validation, model, axis, label)] }
    catch { return [`${axis}.${label}`, { unavailable: true }] }
  })))
  const clearlyInnocuousRows = validation.filter((row) => row.informationTypes.includes('none'))
  const selectedSensitiveThresholds = Object.fromEntries(informationLabels.filter((label) => label !== 'none').map((label) => [label, selectedThresholds[`informationTypes.${label}`]?.threshold]))
  const missingSensitiveThreshold = Object.values(selectedSensitiveThresholds).some((threshold) => !Number.isFinite(threshold))
  const unionFalseBlockRows = missingSensitiveThreshold ? null : clearlyInnocuousRows.filter((row) => Object.entries(selectedSensitiveThresholds).some(([label, threshold]) => (predictScratch(model, row.text).informationTypes[label] ?? 0) > threshold)).length
  const modelJson = JSON.stringify(model)
  const latencySource = validation[0]?.text || 'texto sintético de evaluación'
  const latencyText = latencySource.repeat(Math.ceil(2000 / latencySource.length)).slice(0, 2000)
  const latencies = []
  for (let index = 0; index < 110; index += 1) {
    const start = performance.now()
    predictScratch(model, latencyText)
    latencies.push(performance.now() - start)
  }
  const sortedLatencies = latencies.slice(10).sort((a, b) => a - b)
  const p95Index = Math.min(sortedLatencies.length - 1, Math.ceil(sortedLatencies.length * 0.95) - 1)
  const metrics = {
    experiment: 'scratch-multilabel-bernoulli-naive-bayes-word-bigram-v2',
    trainingRows: train.length,
    validationRows: validation.length,
    threshold: 0.5,
    thresholdSelection: {
      method: 'per-label maximum recall under an independent 5% false-positive-rate cap on rows labelled informationTypes:none',
      results: selectedThresholds,
      unionSensitivePredictionsOnInnocuousRows: {
        falsePositiveRows: unionFalseBlockRows,
        clearlyInnocuousRows: clearlyInnocuousRows.length,
        falsePositiveRate: unionFalseBlockRows === null ? null : unionFalseBlockRows / clearlyInnocuousRows.length,
        scope: 'Any of the seven sensitive information-type predictions; conservative proxy, not end-to-end policy block rate.',
      },
      warning: 'Thresholds were selected and summarized on the same validation split; this is selection-biased and not an independent performance estimate.'
    },
    labelSource: 'synthetic generator annotations; not independently reviewed',
    runtime: `Node ${process.versions.node} on ${process.platform}/${process.arch}; no mobile device measurement`,
    modelSizeBytes: Buffer.byteLength(modelJson),
    warmNodeLatency: { sampleCharacters: latencyText.length, iterationsMeasured: 100, p95Milliseconds: sortedLatencies[p95Index] },
    memoryBytes: process.memoryUsage(),
    metrics: Object.fromEntries(Object.entries(labelAxes).map(([axis, labels]) => [axis, scoreAxis(validation, axis, labels, model)]))
  }
  const resultPath = resolve(dirname(new URL(import.meta.url).pathname), '../results/scratch-validation-metrics.json')
  const artifactPath = resolve(process.env.SHIELD_PHASE5_ARTIFACT_DIR ?? tmpdir(), 'chispa-shield-phase5/scratch-model.json')
  await mkdir(dirname(resultPath), { recursive: true })
  await mkdir(dirname(artifactPath), { recursive: true })
  await writeFile(artifactPath, modelJson)
  await writeFile(resultPath, `${JSON.stringify({ ...metrics, modelArtifact: 'generated outside package by default; not included in package' }, null, 2)}\n`)
  process.stdout.write(`${JSON.stringify({ trainingRows: train.length, validationRows: validation.length, metrics })}\n`)
}
