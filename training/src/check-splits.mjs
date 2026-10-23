import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CRITICAL_CATEGORIES, INFORMATION_TYPES, NOISE_TYPES, PRIVACY_CONTEXTS, SUBJECTS } from './generate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const splits = ['train', 'validation', 'test'];
const MIN_TEST_POSITIVES = 300;
const hash = (value) => createHash('sha256').update(value).digest('hex');
export function assertSplitIsolation(metadata) {
  const splitNames = Object.keys(metadata);
  for (let i = 0; i < splitNames.length; i += 1) for (let j = i + 1; j < splitNames.length; j += 1) {
    const left = splitNames[i]; const right = splitNames[j];
    const families = new Set(metadata[left].map((row) => row.templateFamily));
    const entities = new Set(metadata[left].flatMap((row) => row.entityIds));
    if (metadata[right].some((row) => families.has(row.templateFamily))) throw new Error(`Template-family leakage: ${left}/${right}`);
    if (metadata[right].some((row) => row.entityIds.some((entity) => entities.has(entity)))) throw new Error(`Entity leakage: ${left}/${right}`);
  }
  return true;
}
export async function checkSplits(directory = resolve(root, 'generated')) {
  const metadata = {};
  const textHashes = {};
  const duplicateTextRows = {};
  for (const split of [...splits, 'challenge']) {
    const file = await readFile(resolve(directory, `${split}.jsonl`), 'utf8');
    const splitHashes = [];
    // Se procesa el texto solo para calcular hashes; nunca se conserva ni se muestra.
    metadata[split] = file.trimEnd().split('\n').map((line) => {
      const row = JSON.parse(line);
      splitHashes.push(hash(row.text));
      return { informationTypes: row.informationTypes, privacyContext: row.privacyContext, subject: row.subject, syntheticNoise: row.syntheticNoise, templateFamily: row.templateFamily, entityIds: row.entityIds, split: row.split };
    });
    textHashes[split] = splitHashes;
    duplicateTextRows[split] = splitHashes.length - new Set(splitHashes).size;
  }
  for (const split of [...splits, 'challenge']) if (metadata[split].some((row) => row.split !== split)) throw new Error(`Split metadata mismatch: ${split}`);
  assertSplitIsolation(metadata);
  const positiveCounts = Object.fromEntries(splits.map((split) => [split, Object.fromEntries(CRITICAL_CATEGORIES.map((category) => [category, metadata[split].filter((row) => row.informationTypes.includes(category)).length]))]));
  for (const category of CRITICAL_CATEGORIES) {
    for (const split of ['train', 'validation']) if (positiveCounts[split][category] < 300) throw new Error(`Insufficient ${category} positives in ${split}`);
    if (positiveCounts.test[category] < MIN_TEST_POSITIVES) throw new Error(`Insufficient test positives for ${category}; requires ${MIN_TEST_POSITIVES}`);
  }
  const labelCoverage = Object.fromEntries(['train', 'validation'].map((split) => [split, {
    informationTypes: Object.fromEntries(INFORMATION_TYPES.map((label) => [label, metadata[split].filter((row) => row.informationTypes.includes(label)).length])),
    privacyContext: Object.fromEntries(PRIVACY_CONTEXTS.map((label) => [label, metadata[split].filter((row) => row.privacyContext === label).length])),
    subject: Object.fromEntries(SUBJECTS.map((label) => [label, metadata[split].filter((row) => row.subject === label).length])),
  }]));
  const noiseCoverage = Object.fromEntries(splits.map((split) => [split, Object.fromEntries(NOISE_TYPES.map((type) => [type, metadata[split].filter((row) => row.syntheticNoise === type).length]))]));
  for (const split of splits) if (Object.values(noiseCoverage[split]).some((count) => count < 1)) throw new Error(`Missing synthetic noise type in ${split}`);
  for (const split of ['train', 'validation']) for (const axis of ['informationTypes', 'privacyContext', 'subject']) {
    if (Object.values(labelCoverage[split][axis]).some((count) => count < 1)) throw new Error(`Missing declared ${axis} label in ${split}`);
  }
  const familyCounts = {};
  const syntaxReservations = {};
  for (const split of splits) {
    const base = ({ train: 0, validation: 4, test: 8 })[split];
    familyCounts[split] = {};
    syntaxReservations[split] = {};
    for (const category of CRITICAL_CATEGORIES) {
      const families = new Set(metadata[split].filter((row) => row.informationTypes.includes(category)).map((row) => row.templateFamily).filter((family) => family.startsWith(`school_record__${category}__`)));
      const expected = Array.from({ length: 4 }, (_, index) => `school_record__${category}__syntax_${base + index}`).sort();
      const actual = [...families].sort();
      if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Syntax-family reservation mismatch for ${category} in ${split}`);
      familyCounts[split][category] = actual.length;
      syntaxReservations[split][category] = actual;
    }
  }
  const negativeFamilyCounts = {};
  for (const split of splits) {
    const base = ({ train: 0, validation: 6, test: 12 })[split];
    const families = [...new Set(metadata[split].filter((row) => row.informationTypes.includes('none')).map((row) => row.templateFamily).filter((family) => family.startsWith('didactic_negative__')))].sort();
    const expected = Array.from({ length: 6 }, (_, index) => `didactic_negative__syntax_${base + index}`).sort();
    if (JSON.stringify(families) !== JSON.stringify(expected)) throw new Error(`Negative syntax-family reservation mismatch in ${split}`);
    negativeFamilyCounts[split] = families.length;
  }
  let crossSplitExactTextHashes = 0;
  const seenTextHashes = new Set();
  for (const split of [...splits, 'challenge']) for (const textHash of new Set(textHashes[split])) {
    if (seenTextHashes.has(textHash)) crossSplitExactTextHashes += 1;
    seenTextHashes.add(textHash);
  }
  const manifest = JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8'));
  for (const split of [...splits, 'challenge']) {
    const file = await readFile(resolve(directory, `${split}.jsonl`));
    if (hash(file) !== manifest.sha256[split]) throw new Error(`Hash mismatch: ${split}`);
    if (metadata[split].length !== manifest.rowCounts[split]) throw new Error(`Count mismatch: ${split}`);
  }
  if (crossSplitExactTextHashes !== 0 || Object.values(duplicateTextRows).some((count) => count !== 0)) throw new Error('Duplicate synthetic text detected; aggregate only');
  if (manifest.crossSplitExactTextHashes !== crossSplitExactTextHashes || [...splits, 'challenge'].some((split) => manifest.duplicateTextRows[split] !== duplicateTextRows[split])) throw new Error('Duplicate-text aggregate mismatch');
  if (splits.some((split) => JSON.stringify(noiseCoverage[split]) !== JSON.stringify(manifest.noiseCounts[split]))) throw new Error('Noise count mismatch');
  return { rows: Object.fromEntries([...splits, 'challenge'].map((s) => [s, metadata[s].length])), positiveCounts, labelCoverage, noiseCoverage, familyCounts, syntaxReservations, negativeFamilyCounts, duplicateTextRows, crossSplitExactTextHashes, hashesVerified: true, familyLeakage: false, entityLeakage: false, testGateThreshold: MIN_TEST_POSITIVES };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await checkSplits(), null, 2));
