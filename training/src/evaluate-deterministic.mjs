import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeText } from '../../dist/index.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const rows = (await readFile(resolve(root, 'generated/validation.jsonl'), 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
const categoryDetections = {
  direct_identifier: ['uruguay_id', 'phone', 'email', 'configured_id'],
  person_name: ['person_name'],
  grade_linked: ['student_record'],
  medical_psychopedagogical: ['health'],
  family_relationship: ['family_relation'],
  indirect_identifier: ['indirect_identifier'],
  address: ['address'],
}

const metrics = {}
for (const [label, detectorCategories] of Object.entries(categoryDetections)) {
  const counts = { tp: 0, fp: 0, fn: 0, tn: 0 }
  for (const row of rows) {
    const actual = row.informationTypes.includes(label)
    const detections = await analyzeText(row.text)
    const predicted = detections.detections.some((item) => detectorCategories.includes(item.category))
    if (actual && predicted) counts.tp += 1
    else if (actual) counts.fn += 1
    else if (predicted) counts.fp += 1
    else counts.tn += 1
  }
  metrics[label] = {
    ...counts,
    precision: counts.tp + counts.fp === 0 ? null : counts.tp / (counts.tp + counts.fp),
    recall: counts.tp + counts.fn === 0 ? null : counts.tp / (counts.tp + counts.fn),
    labelSource: 'synthetic generator annotations; not independently reviewed',
  }
}

const sample = `${rows[0]?.text ?? ''} `.repeat(2000).slice(0, 2000)
const latencies = []
for (let index = 0; index < 110; index += 1) {
  const start = performance.now()
  await analyzeText(sample)
  latencies.push(performance.now() - start)
}
const measured = latencies.slice(10).sort((a, b) => a - b)
const p95Index = Math.min(measured.length - 1, Math.ceil(measured.length * 0.95) - 1)
const report = {
  experiment: 'deterministic-baseline-validation-v1',
  validationRows: rows.length,
  runtime: `Node ${process.versions.node} on ${process.platform}/${process.arch}; no mobile device measurement`,
  labelSource: 'synthetic generator annotations; not independently reviewed',
  warmNodeLatency: { sampleCharacters: sample.length, iterationsMeasured: 100, p95Milliseconds: measured[p95Index] },
  memoryBytes: process.memoryUsage(),
  metrics,
}
const resultPath = resolve(root, 'results/deterministic-validation-metrics.json')
await import('node:fs/promises').then(({ mkdir }) => mkdir(dirname(resultPath), { recursive: true }))
await writeFile(resultPath, `${JSON.stringify(report, null, 2)}\n`)
process.stdout.write(`${JSON.stringify(report)}\n`)
