import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeText } from '../../dist/index.js'
import { predictScratch, trainScratchClassifier } from './model-scratch.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readRows = async (name) => (await readFile(resolve(root, `generated/${name}.jsonl`), 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
const [train, validation] = await Promise.all([readRows('train'), readRows('validation')])
const scratch = trainScratchClassifier(train)
const personPositive = validation.filter((row) => row.informationTypes.includes('person_name'))
const scratchScores = personPositive.map((row) => predictScratch(scratch, row.text).informationTypes.person_name)

const nameCueCounts = { explicitRoleCue: 0, capitalizedTwoWordSequence: 0, neitherHeuristicCue: 0 }
let baselineNameRows = 0
let baselinePersonNameSpans = 0
let baselineNameFalseNegativeRows = 0
const contextualErrors = Object.fromEntries(['grade_linked', 'family_relationship', 'indirect_identifier'].map((label) => [label, { rows: 0, detectorRows: 0, falseNegativeRows: 0 }]))
const contextDetectionCategory = { grade_linked: 'student_record', family_relationship: 'family_relation', indirect_identifier: 'indirect_identifier' }

for (const row of validation) {
  const analysis = await analyzeText(row.text)
  const detections = analysis.detections
  if (row.informationTypes.includes('person_name')) {
    const names = detections.filter((item) => item.category === 'person_name')
    if (names.length) baselineNameRows += 1
    baselinePersonNameSpans += names.filter((item) => Number.isInteger(item.start) && Number.isInteger(item.end) && item.end > item.start).length
    if (!names.length) baselineNameFalseNegativeRows += 1
    const hasRole = /\b(?:estudiante|niñ[oa]|docente|maestra?|profesor(?:a)?)\b/iu.test(row.text)
    const hasPair = /\b\p{Lu}[\p{L}'’-]+\s+\p{Lu}[\p{L}'’-]+\b/u.test(row.text)
    if (hasRole) nameCueCounts.explicitRoleCue += 1
    else if (hasPair) nameCueCounts.capitalizedTwoWordSequence += 1
    else nameCueCounts.neitherHeuristicCue += 1
  }
  for (const label of Object.keys(contextualErrors)) {
    if (!row.informationTypes.includes(label)) continue
    const target = contextualErrors[label]
    target.rows += 1
    const matched = detections.some((item) => item.category === contextDetectionCategory[label])
    if (matched) target.detectorRows += 1
    else target.falseNegativeRows += 1
  }
}

const sortedScratchScores = [...scratchScores].sort((a, b) => a - b)
const distribution = Object.fromEntries([0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 1].map((quantile) => [String(quantile), sortedScratchScores[Math.min(sortedScratchScores.length - 1, Math.floor(quantile * (sortedScratchScores.length - 1)))]]))
const report = {
  experiment: 'validation-only-error-analysis-v1',
  rows: { training: train.length, validation: validation.length },
  labels: 'synthetic generator row labels; not independently reviewed',
  nerVsContext: {
    ner: 'The datasets contain no gold entity spans. Span precision/recall/F1 are not measurable. This section only reports whether the baseline emitted person_name spans on person_name-labelled rows.',
    baselinePersonName: { positiveRows: personPositive.length, rowsWithOneOrMoreNameSpans: baselineNameRows, rowsWithoutNameSpan: baselineNameFalseNegativeRows, emittedValidOffsetSpans: baselinePersonNameSpans, detectionRecallByRowDiagnosticOnly: baselineNameRows / Math.max(1, personPositive.length), note: 'Row labels are not span annotations; diagnostic is not NER accuracy.' },
    nameCueDiagnostics: nameCueCounts,
    scratch: { task: 'whole-row multilabel classification; emits no entity offsets', personNamePositiveRows: personPositive.length, scoreQuantiles: distribution, predictedAtDefaultThreshold050: scratchScores.filter((score) => score > 0.5).length, falseNegativeRowsAtDefaultThreshold050: scratchScores.filter((score) => score <= 0.5).length },
  },
  contextualCategoryErrors: contextualErrors,
  interpretation: [
    'Entity recognition asks which character offsets correspond to a person mention. Row-level privacy classification asks whether the full text has a sensitive information type, context, or subject. The present generated files label only rows.',
    'Scratch Naive Bayes is not a NER model. Character n-grams let it associate entity spellings with classes even though validation reserves entity values; removed in this revision. The remaining word/bigram model still sees a large lexical shift and label/template correlation.',
    'Baseline contextual rules are precision-oriented lexical patterns. The synthetic category recipes include paraphrases and combinations beyond their cue lists; a missing contextual category rule is distinct from failure to locate a name span.',
  ],
}
const destination = resolve(root, 'results/error-analysis-validation.json')
await mkdir(dirname(destination), { recursive: true })
await writeFile(destination, `${JSON.stringify(report, null, 2)}\n`)
process.stdout.write(`${JSON.stringify(report)}\n`)
