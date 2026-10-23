import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readReviewDataset } from './review-dataset.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const informationTypes = new Set(['direct_identifier', 'person_name', 'grade_linked', 'medical_psychopedagogical', 'family_relationship', 'indirect_identifier', 'address', 'none'])
const contexts = new Set(['fictional', 'real-synthetic', 'ambiguous'])
const subjects = new Set(['student', 'teacher', 'family_member', 'public_historical', 'third_party', 'unknown', 'none'])
const categories = new Set(['direct_identifier', 'person_name', 'grade_linked', 'medical_psychopedagogical', 'family_relationship', 'indirect_identifier', 'address'])

export function validateHumanAnnotation(row, annotation) {
  if (annotation?.humanEntered !== true) throw new Error('A human must explicitly enter and confirm the annotation.')
  if (!Array.isArray(annotation.informationTypes) || annotation.informationTypes.some((label) => !informationTypes.has(label))) throw new Error('Invalid informationTypes.')
  if (!contexts.has(annotation.privacyContext) || !subjects.has(annotation.subject)) throw new Error('Invalid context or subject label.')
  if (!Array.isArray(annotation.spans)) throw new Error('Explicit spans are required; use an empty array when no personal mention is present.')
  for (const span of annotation.spans) {
    if (!Number.isInteger(span.start) || !Number.isInteger(span.end) || span.start < 0 || span.end <= span.start || span.end > row.text.length || !categories.has(span.category)) throw new Error('Invalid span offsets or category.')
    if (!row.text.slice(span.start, span.end).trim()) throw new Error('Span must select visible text.')
  }
  return {
    action: 'human-reviewed',
    informationTypes: [...annotation.informationTypes],
    privacyContext: annotation.privacyContext,
    subject: annotation.subject,
    spans: annotation.spans.map(({ start, end, category }) => ({ start, end, category })),
  }
}

export async function appendHumanAnnotation({ datasetPath, rowId, reviewer, annotation, outputPath }) {
  if (!/^reviewer-[a-f0-9]{8}$/u.test(reviewer ?? '')) throw new Error('Reviewer must use reviewer-ID syntax; this identifier is self-asserted, not authenticated.')
  const dataset = await readReviewDataset(datasetPath)
  const rows = dataset.text.trimEnd().split('\n').map((line) => JSON.parse(line))
  const row = rows.find((candidate) => candidate.id === rowId)
  if (!row) throw new Error('Unknown sample id.')
  const result = validateHumanAnnotation(row, annotation)
  const destination = outputPath ?? resolve(root, 'results/manual-span-reviews.jsonl')
  await mkdir(dirname(destination), { recursive: true })
  await appendFile(destination, `${JSON.stringify({ rowId, reviewer, annotationMethod: 'manual-terminal-entry', ...result, reviewedAt: new Date().toISOString() })}\n`, { flag: 'a' })
  return destination
}

function arg(name) { const index = process.argv.indexOf(`--${name}`); return index < 0 ? undefined : process.argv[index + 1] }

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const datasetPath = arg('dataset')
  const rowId = arg('id')
  const reviewer = arg('reviewer')
  try {
    if (!datasetPath || !rowId || !reviewer) throw new Error('Usage: node training/src/review-spans.mjs --dataset training/generated/validation.jsonl --id validation-000001 --reviewer reviewer-a1b2c3d4')
    const dataset = await readReviewDataset(datasetPath)
    const rows = dataset.text.trimEnd().split('\n').map((line) => JSON.parse(line))
    const row = rows.find((candidate) => candidate.id === rowId)
    if (!row) throw new Error('Unknown sample id.')
    process.stdout.write(`ID ${rowId}\n\n${row.text}\n\nIngresá manualmente JSON con informationTypes, privacyContext, subject y spans [{start,end,category}]. Los offsets son índices UTF-16 del texto mostrado. Ejemplo de forma: {"informationTypes":["person_name"],"privacyContext":"ambiguous","subject":"student","spans":[{"start":0,"end":5,"category":"person_name"}]}\n`)
    const terminal = createInterface({ input: process.stdin, output: process.stdout })
    const input = await terminal.question('Anotación manual (o Ctrl+C para cancelar): ')
    terminal.close()
    const annotation = { ...JSON.parse(input), humanEntered: true }
    process.stdout.write(`${await appendHumanAnnotation({ datasetPath: dataset.path, rowId, reviewer, annotation })}\n`)
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Manual annotation failed.'}\n`)
    process.exitCode = 1
  }
}
