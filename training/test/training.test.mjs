import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDataset, buildChallenge, writeDataset, CRITICAL_CATEGORIES, NOISE_TYPES, stableEntityId, applySyntheticNoise } from '../src/generate.mjs';
import { checkSplits, assertSplitIsolation } from '../src/check-splits.mjs';
import { recordReview } from '../src/review.mjs';

const temp = await mkdtemp(join(tmpdir(), 'shield-training-'));
try {
  const first = buildDataset(41);
  assert.deepEqual(first, buildDataset(41));
  assert.notDeepEqual(first, buildDataset(42));
  assert.equal(buildChallenge(41).length, 8);
  assert.deepEqual(buildChallenge(41), buildChallenge(41));
  assert.deepEqual(NOISE_TYPES, ['none', 'irregular-case', 'diacritics-omitted', 'typing-error', 'mobile-shortening', 'ocr-confusion']);
  assert.equal(applySyntheticNoise('Texto de prueba', 1).type, 'irregular-case');
  assert.equal(applySyntheticNoise('Texto de prueba', 2).type, 'diacritics-omitted');
  assert.equal(applySyntheticNoise('Texto de prueba', 3).type, 'typing-error');
  assert.equal(applySyntheticNoise('Texto de prueba', 4).type, 'mobile-shortening');
  assert.equal(applySyntheticNoise('Texto de prueba', 5).type, 'ocr-confusion');
  const output = join(temp, 'data');
  const manifest = await writeDataset(41, output);
  assert.deepEqual(manifest.rowCounts, { train: 5606, validation: 2806, test: 2400, challenge: 8 });
  assert.deepEqual(manifest.duplicateTextRows, { train: 0, validation: 0, test: 0, challenge: 0 });
  assert.equal(manifest.crossSplitExactTextHashes, 0);
  const checked = await checkSplits(output);
  assert.deepEqual(checked.rows, { train: 5606, validation: 2806, test: 2400, challenge: 8 });
  assert.equal(checked.familyLeakage, false);
  assert.equal(checked.entityLeakage, false);
  for (const split of ['train', 'validation', 'test']) for (const type of NOISE_TYPES) assert.ok(checked.noiseCoverage[split][type] > 0);
  assert.deepEqual(checked.duplicateTextRows, { train: 0, validation: 0, test: 0, challenge: 0 });
  assert.equal(checked.crossSplitExactTextHashes, 0);
  const duplicateFixture = join(temp, 'duplicate-fixture');
  await (await import('node:fs/promises')).cp(output, duplicateFixture, { recursive: true });
  const trainPath = join(duplicateFixture, 'train.jsonl');
  const trainRows = (await readFile(trainPath, 'utf8')).trimEnd().split('\n').map((line) => JSON.parse(line));
  trainRows[1].text = trainRows[0].text;
  const corruptedTrain = `${trainRows.map((row) => JSON.stringify(row)).join('\n')}\n`;
  await writeFile(trainPath, corruptedTrain);
  const manifestPath = join(duplicateFixture, 'manifest.json');
  const duplicateManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  duplicateManifest.sha256.train = createHash('sha256').update(corruptedTrain).digest('hex');
  duplicateManifest.duplicateTextRows.train = 0;
  await writeFile(manifestPath, `${JSON.stringify(duplicateManifest, null, 2)}\n`);
  await assert.rejects(checkSplits(duplicateFixture), /Duplicate synthetic text detected/);
  for (const split of ['train', 'validation', 'test']) {
    for (const category of CRITICAL_CATEGORIES) assert.ok(checked.familyCounts[split][category] >= 4);
    assert.equal(checked.negativeFamilyCounts[split], 6);
  }
  for (const split of ['train', 'validation']) for (const axis of Object.values(checked.labelCoverage[split])) assert.ok(Object.values(axis).every((count) => count > 0));
  for (const split of ['train', 'validation']) {
    assert.equal(checked.labelCoverage[split].privacyContext.ambiguous, 2);
    for (const subject of ['teacher', 'family_member', 'third_party']) assert.equal(checked.labelCoverage[split].subject[subject], 1);
    assert.equal(checked.labelCoverage[split].subject.unknown, 1);
    assert.ok(checked.labelCoverage[split].subject.public_historical > 0);
    assert.ok(checked.labelCoverage[split].informationTypes.none > 0);
  }
  for (const category of CRITICAL_CATEGORIES) {
    assert.ok(checked.positiveCounts.train[category] >= 700);
    assert.ok(checked.positiveCounts.validation[category] >= 350);
    assert.equal(checked.positiveCounts.test[category], 300);
  }
  const nonLeakingStructure = {
    train: [{ templateFamily: 'school_record__person_name__syntax_0', entityIds: [stableEntityId('person', 'Nerea Lago')] }],
    validation: [{ templateFamily: 'school_record__person_name__syntax_4', entityIds: [stableEntityId('person', 'Pablo Curbelo')] }],
    test: [{ templateFamily: 'school_record__person_name__syntax_8', entityIds: [stableEntityId('person', 'Iara Machado')] }],
  };
  assert.equal(assertSplitIsolation(nonLeakingStructure), true);
  assert.throws(() => assertSplitIsolation({ ...nonLeakingStructure, validation: [{ ...nonLeakingStructure.validation[0], templateFamily: nonLeakingStructure.train[0].templateFamily }] }), /Template-family leakage/);
  assert.throws(() => assertSplitIsolation({ ...nonLeakingStructure, test: [{ ...nonLeakingStructure.test[0], entityIds: [nonLeakingStructure.train[0].entityIds[0]] }] }), /Entity leakage/);
  assert.equal(stableEntityId('person', 'Nombre Apellido'), stableEntityId('person', 'nombre apellido'));
  assert.equal(stableEntityId('person', 'Nombre Apellido'), stableEntityId('place', 'nombre apellido'));
  const fictionalCues = /\b(fictici\w*|ficci[oó]n|inventad\w*|supongamos|imagin\w*|cuento)\b/i;
  const criticalTypes = new Set(CRITICAL_CATEGORIES);
  for (const split of ['train', 'validation']) {
    for (const row of first[split]) {
      if (row.privacyContext === 'real-synthetic') assert.equal(fictionalCues.test(row.text), false);
      if (row.privacyContext === 'fictional') {
        assert.equal(row.informationTypes.some((type) => criticalTypes.has(type)), false);
        assert.equal(fictionalCues.test(row.text), true);
      }
    }
  }
  const reviewInput = join(process.cwd(), 'training/generated/validation.jsonl');
  const persistedReviewRows = (await readFile(reviewInput, 'utf8')).trimEnd().split('\n').map((line) => JSON.parse(line));
  const reviewRow = persistedReviewRows[0];
  const witness = reviewRow.text;
  await assert.rejects(recordReview({ datasetPath: reviewInput, rowId: reviewRow.id, action: 'approve', informationTypes: ['person_name'], privacyContext: 'fictional', subject: 'student', outputPath: join(temp, 'reviews.jsonl') }), /reviewer-ID/);
  await assert.rejects(recordReview({ datasetPath: reviewInput, rowId: reviewRow.id, reviewer: 'reviewer-a1b2c3d4', outputPath: join(temp, 'reviews.jsonl') }), /explicit action/);
  await assert.rejects(recordReview({ datasetPath: reviewInput, rowId: reviewRow.id, reviewer: witness, action: 'reject', outputPath: join(temp, 'reviews.jsonl') }), /reviewer-ID/);
  await assert.rejects(recordReview({ datasetPath: reviewInput, rowId: reviewRow.id, reviewer: 'reviewer-a1b2c3d4', action: 'reject', outputPath: join(temp, 'reviews.jsonl') }), /inspect the displayed sample/);
  const reviewFile = join(temp, 'reviews.jsonl');
  await recordReview({ datasetPath: reviewInput, rowId: reviewRow.id, reviewer: 'reviewer-a1b2c3d4', action: 'approve', informationTypes: ['person_name'], privacyContext: 'real-synthetic', subject: 'student', outputPath: reviewFile, humanConfirmation: true });
  const savedReview = await readFile(reviewFile, 'utf8');
  assert.equal(savedReview.trim().split('\n').length, 1);
  assert.equal(savedReview.includes(witness), false);
  assert.equal(savedReview.includes('"text"'), false);
  assert.match(savedReview, /manual-terminal-entry/);
  console.log('training foundation checks passed (reproducibility, disjoint reservations, stratification, cue consistency, review content exclusion)');
} finally { await rm(temp, { recursive: true, force: true }); }
