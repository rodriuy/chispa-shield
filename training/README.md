# Context training data foundation

This directory contains deterministic, fully synthetic Spanish-language data shaped around Uruguayan school contexts. It contains no Chispa user data and adds no package, model, or data dependency.

## Reproduce

From `open-source/chispa-shield`:

```sh
node training/src/generate.mjs 20261017
node training/src/check-splits.mjs
node --test training/test/training.test.mjs training/test/model-scratch.test.mjs
node training/src/experiments.mjs
npm run build && node training/src/evaluate-deterministic.mjs
node training/src/error-analysis.mjs
node --test training/test/analysis.test.mjs
```

Version 2.2.0 allocates four explicit syntactic forms per critical category to each split (12 forms per category in total) and six different didactic-negative forms per split. `templateFamily` names the actual form ID; the checker enforces the reserved form ranges. Train, validation, test, and challenge use disjoint synthetic entity values and name components. Entity IDs are stable hashes of normalized values without a split salt, so reusing a value across partitions produces the same ID and fails the checker. The generator creates at least 700 positive rows per critical category for train, 350 for validation, and 300 for test, plus fictional negatives and six label-axis coverage rows in train and validation. Category labels are stratified. Training, validation and test also include deterministic variants with irregular case, omitted accents, typing errors, mobile abbreviations and OCR-like character confusions. Aggregate exact-duplicate diagnostics fail the checker if repeated text appears within or across any split, including challenge. `generated/manifest.json` records seed, version, exact family reservations, entity counts, label/noise counts, duplicate counts, and per-file SHA-256. The checker reports aggregate metadata only and never prints sample text. Test data must remain sealed for final evaluation after acceptance thresholds are confirmed.

The challenge set is composed by a separate narrative recipe with a separate entity pool; the checker also checks its entity and family IDs against the other partitions. It is labelled `unreviewed` on all axes until independent human annotation; it is not part of model selection or an automatic score. Train and validation contain examples covering every declared information-type, privacy-context, and subject label, including `ambiguous`, `teacher`, `family_member`, `third_party`, `unknown`, and `none`. Those coverage examples are synthetic and are not claims of human review.

`real-synthetic` identifies a generated example that simulates an individual record. The generator avoids contradictory fiction cues in that class. `fictional` examples have an explicit fictional/task cue and do not carry critical information-type labels. This is a consistency check on generator construction, not evidence that the heuristic labels are correct.

## Human review

The generator never marks examples reviewed. The row-label CLI requires a reviewer ID in `reviewer-<8 lowercase hex digits>` form, sample ID, explicit action, and an interactive human confirmation after displaying the selected row. `approve` and `correct` require all label axes; `reject` stores no labels. The append-only review record stores only sample ID, reviewer ID, action, labels, method, and timestamp. It never serializes the sample text or arbitrary free-form input. Example:

```sh
node training/src/review.mjs --dataset training/generated/train.jsonl --id train-000001 --reviewer reviewer-a1b2c3d4 --action approve --types person_name --context real-synthetic --subject student
```

Do not claim review unless a person actually performed it. Local review records must not be represented as completed review when none exists.

## Scope and limitations

The labels are synthetic generator annotations, not independently reviewed ground truth. Despite disjoint syntactic constructions and entity values, the examples remain generated from a finite set of templates and do not establish generalization to real documents. `node training/src/experiments.mjs` trains the scratch classifier on `train.jsonl`, scores `validation.jsonl`, writes aggregate validation metrics here, and puts the model artifact under the operating system temporary directory by default. The generated weights are not included in the package. `npm run build && node training/src/evaluate-deterministic.mjs` reports the deterministic baseline on the same validation split. These exploratory validation metrics do not establish detector coverage, model quality, threshold acceptance, real-world generalization, or category validation. The pre-trained comparison remains blocked until both the weights and pre-training data have documented, compatible licensing and provenance. Neither approach changes Chispa runtime behavior.

The scratch model is a row-level multi-label classifier, not a named-entity recognizer: it returns no offsets. The baseline emits spans, but the generated labels are not span gold data, so the row labels cannot be used as NER accuracy. `node training/src/error-analysis.mjs` reports only diagnostics that are supportable from existing validation annotations and explicitly labels these limits.

For independent human annotations, use `node training/src/review-spans.mjs --dataset training/generated/validation.jsonl --id validation-000001 --reviewer reviewer-a1b2c3d4`. The CLI displays one synthetic row and requires a person to enter the classification labels and exact UTF-16 offsets manually. It writes only row ID, reviewer ID, manually entered labels, spans, and timestamp. No examples are marked reviewed by generation or by model output. The reviewer ID is self-asserted rather than authenticated. Keep all manually reviewed data separate from training until its protocol and intended use are approved. No human annotation is currently reported as completed.

`node training/src/error-analysis.mjs` and `node training/src/experiments.mjs` use train/validation only. Scratch thresholds are tuned per label against validation `informationTypes:none` rows; the script also reports the combined false-positive rate over those rows, which can exceed 5% even when each label individually meets the cap. Selection and summary on the same validation split are selection-biased and are not independent acceptance evidence. See [`RESULTS.md`](./RESULTS.md) for the aggregate validation comparison, error analysis, runtime measurements, and recommendation. No scores from the sealed test set are included.
