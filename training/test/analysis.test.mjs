import test from 'node:test'
import assert from 'node:assert/strict'
import { link, mkdtemp, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chooseThresholdByFalsePositiveCap, trainScratchClassifier } from '../src/model-scratch.mjs'
import { appendHumanAnnotation, validateHumanAnnotation } from '../src/review-spans.mjs'
import { readReviewDataset } from '../src/review-dataset.mjs'

test('scratch threshold is selected only against an explicit false-positive cap', () => {
  const rows = [
    { text: 'la estudiante Ana tiene nota 8', informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student' },
    { text: 'la estudiante Belén tiene nota 9', informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student' },
    { text: 'la docente prepara una actividad', informationTypes: ['none'], privacyContext: 'fictional', subject: 'none' },
    { text: 'planificar una clase de historia', informationTypes: ['none'], privacyContext: 'fictional', subject: 'none' },
  ]
  const model = trainScratchClassifier(rows)
  const selected = chooseThresholdByFalsePositiveCap(rows, model, 'informationTypes', 'person_name', { cap: 0.05 })
  assert.equal(selected.falsePositiveCap, 0.05)
  assert.equal(selected.innocuous, 2)
  assert.equal(selected.selectionData, 'validation; exploratory and selection-biased')
})

test('span review validates offsets and stores no source text', async () => {
  const row = { id: 'validation-synthetic', text: 'Ana Pérez recibió 8', informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student' }
  assert.throws(() => validateHumanAnnotation(row, { informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student', spans: [] }), /human must explicitly/)
  assert.throws(() => validateHumanAnnotation(row, { humanEntered: true, informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student', spans: [{ start: 0, end: 999, category: 'person_name' }] }), /Invalid span/)
  const temp = await mkdtemp(join(tmpdir(), 'shield-human-review-'))
  try {
    const datasetPath = join(process.cwd(), 'training/generated/validation.jsonl')
    const generatedRows = (await readFile(datasetPath, 'utf8')).trimEnd().split('\n').map((line) => JSON.parse(line))
    const reviewedRow = generatedRows.find((candidate) => candidate.informationTypes.includes('person_name'))
    const outputPath = join(temp, 'review.jsonl')
    const span = reviewedRow.text.indexOf(' ')
    await appendHumanAnnotation({ datasetPath, rowId: reviewedRow.id, reviewer: 'reviewer-a1b2c3d4', outputPath, annotation: { humanEntered: true, informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student', spans: [{ start: span + 1, end: span + 2, category: 'person_name' }] } })
    const output = await readFile(outputPath, 'utf8')
    assert.equal(output.includes(reviewedRow.text), false)
    assert.equal(output.includes('"text"'), false)
    assert.match(output, /manual-terminal-entry/u)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})

async function createSplitFixture(directory) {
  const generated = join(directory, 'generated')
  await (await import('node:fs/promises')).mkdir(generated)
  for (const name of ['train.jsonl', 'validation.jsonl', 'test.jsonl', 'challenge.jsonl']) {
    await writeFile(join(generated, name), `sealed-or-allowed-fixture-${name}\n`)
  }
  return generated
}

test('manual review rejects a symlink whose target is named test.jsonl before returning contents', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'shield-review-symlink-'))
  try {
    const generated = await createSplitFixture(temp)
    const alias = join(temp, 'validation.jsonl')
    await symlink(join(generated, 'test.jsonl'), alias)
    await assert.rejects(readReviewDataset(alias, generated), /canonical train.jsonl or validation.jsonl/u)
    await unlink(join(generated, 'validation.jsonl'))
    await symlink(join(generated, 'test.jsonl'), join(generated, 'validation.jsonl'))
    await assert.rejects(readReviewDataset(join(generated, 'validation.jsonl'), generated), /regular files, not symbolic links/u)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})

test('manual review rejects hard-linked train or validation aliases to sealed splits before reading', async () => {
  for (const [reviewable, sealed] of [['validation.jsonl', 'test.jsonl'], ['train.jsonl', 'challenge.jsonl']]) {
    const temp = await mkdtemp(join(tmpdir(), 'shield-review-hardlink-'))
    try {
      const generated = await createSplitFixture(temp)
      await unlink(join(generated, reviewable))
      await link(join(generated, sealed), join(generated, reviewable))
      await assert.rejects(readReviewDataset(join(generated, reviewable), generated), /shares an inode with sealed/u)
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  }
})
