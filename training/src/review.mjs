import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { readReviewDataset } from './review-dataset.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const allowedActions = new Set(['approve', 'correct', 'reject']);
const allowedTypes = new Set(['direct_identifier', 'person_name', 'grade_linked', 'medical_psychopedagogical', 'family_relationship', 'indirect_identifier', 'address', 'none']);
const contexts = new Set(['fictional', 'real-synthetic', 'ambiguous']);
const subjects = new Set(['student', 'teacher', 'family_member', 'public_historical', 'third_party', 'unknown', 'none']);
function arg(name) { const index = process.argv.indexOf(`--${name}`); return index < 0 ? undefined : process.argv[index + 1]; }
export async function recordReview({ datasetPath, rowId, reviewer, action, informationTypes, privacyContext, subject, outputPath, humanConfirmation }) {
  if (!/^reviewer-[a-f0-9]{8}$/.test(reviewer ?? '')) throw new Error('Reviewer must use reviewer-ID syntax, not free-form text');
  if (!allowedActions.has(action)) throw new Error('An explicit action is required: approve, correct, or reject');
  if (humanConfirmation !== true) throw new Error('A person must inspect the displayed sample and confirm the review.');
  const dataset = await readReviewDataset(datasetPath);
  const rows = dataset.text.trimEnd().split('\n').map((line) => JSON.parse(line));
  const row = rows.find((item) => item.id === rowId);
  if (!row) throw new Error('Unknown sample id');
  const labels = { informationTypes, privacyContext, subject };
  if (action !== 'reject' && (!Array.isArray(informationTypes) || informationTypes.some((v) => !allowedTypes.has(v)) || !contexts.has(privacyContext) || !subjects.has(subject))) {
    throw new Error('Valid labels are required for approve/correct');
  }
  const destination = outputPath ?? resolve(root, 'generated/manual-reviews.jsonl');
  await mkdir(dirname(destination), { recursive: true });
  await appendFile(destination, `${JSON.stringify({ rowId, reviewer: reviewer.trim(), action, labels: action === 'reject' ? null : labels, annotationMethod: 'manual-terminal-entry', reviewedAt: new Date().toISOString() })}\n`, { flag: 'a' });
  return destination;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const datasetPath = arg('dataset'); const rowId = arg('id'); const reviewer = arg('reviewer'); const action = arg('action');
    if (!datasetPath || !rowId || !reviewer || !action) throw new Error('Usage: node src/review.mjs --dataset PATH --id ROW_ID --reviewer ID --action approve|correct|reject [--types a,b --context LABEL --subject LABEL]');
    const informationTypes = (arg('types') ?? '').split(',').filter(Boolean);
    const dataset = await readReviewDataset(datasetPath);
    const rows = dataset.text.trimEnd().split('\n').map((line) => JSON.parse(line));
    const row = rows.find((item) => item.id === rowId);
    if (!row) throw new Error('Unknown sample id');
    process.stdout.write(`ID ${rowId}\n\n${row.text}\n\n`);
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    const confirmation = await terminal.question('¿Revisaste personalmente este ejemplo sintético y sus etiquetas? Escribí SI para confirmar: ');
    terminal.close();
    if (confirmation !== 'SI') throw new Error('Review not confirmed; no review record written.');
    console.log(await recordReview({ datasetPath: dataset.path, rowId, reviewer, action, informationTypes, privacyContext: arg('context'), subject: arg('subject'), humanConfirmation: true }));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
