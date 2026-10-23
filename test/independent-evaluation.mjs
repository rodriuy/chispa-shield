import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { analyzeText, createPolicy, sanitize } from '../dist/index.js'

const cases = JSON.parse(await readFile(new URL('./independent-cases.json', import.meta.url), 'utf8'))
const categories = new Map()
let negativeCases = 0
let negativeFalsePositives = 0
let conditionalDetected = 0
let conditionalSanitizedOrBlocked = 0
let endToEndLeaks = 0
const knownMisses = []

for (const item of cases) {
  const result = await analyzeText(item.text)
  assert.equal(result.analyzed, true, `Reference case ${item.id} was not analyzed`)
  if (item.expected === null) {
    negativeCases += 1
    if (result.detections.length) negativeFalsePositives += 1
    continue
  }

  assert.equal(typeof item.expectedText, 'string', `Missing independent span annotation: ${item.id}`)
  const row = categories.get(item.expected) ?? { positive: 0, detected: 0, falseNegative: 0 }
  row.positive += 1
  const spanStart = item.text.indexOf(item.expectedText)
  assert.notEqual(spanStart, -1, `Annotation not present in example: ${item.id}`)
  const spanEnd = spanStart + item.expectedText.length
  const matched = result.detections.some((detection) => detection.category === item.expected && detection.start < spanEnd && spanStart < detection.end)
  if (matched) {
    row.detected += 1
    conditionalDetected += 1
    const cleaned = await sanitize(item.text, result.detections, createPolicy(), { mode: 'marker' })
    const blocked = cleaned.status === 'blocked' || cleaned.status === 'failed'
    const removed = cleaned.status === 'sanitized' && !cleaned.text?.includes(item.expectedText)
    if (blocked || removed) conditionalSanitizedOrBlocked += 1
    if (!blocked && cleaned.text?.includes(item.expectedText)) endToEndLeaks += 1
  } else {
    row.falseNegative += 1
    if (item.knownExpectedMiss) knownMisses.push(item.id)
    else assert.fail(`Unexpected synthetic reference omission: ${item.id}`)
    endToEndLeaks += 1
  }
  categories.set(item.expected, row)
}

assert.deepEqual(knownMisses.sort(), ['name_without_role'])
const categoryReport = Object.fromEntries([...categories.entries()].map(([category, row]) => [category, {
  ...row,
  recall: `${row.detected}/${row.positive} (${(100 * row.detected / row.positive).toFixed(1)}%)`
}]))
const percent = (numerator, denominator) => `${numerator}/${denominator} (${denominator ? (100 * numerator / denominator).toFixed(1) : 'n/a'}%)`
process.stdout.write(`${JSON.stringify({
  dataset: { label: 'synthetic, hand-authored reference cases; not a representative corpus', cases: cases.length },
  detection: { byCategory: categoryReport, negativeCases, negativeCasesFlagged: negativeFalsePositives },
  sanitationConditionalOnDetection: percent(conditionalSanitizedOrBlocked, conditionalDetected),
  endToEndSensitiveSpanLeaks: `${endToEndLeaks}/${[...categories.values()].reduce((sum, row) => sum + row.positive, 0)}`,
  knownMisses
}, null, 2)}\n`)
