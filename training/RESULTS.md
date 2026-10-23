# Exploratory Phase 5 comparison

All measured results below use the existing synthetic **validation** split only (2,806 rows). Labels were produced by the dataset generator, not reviewed independently. No model-selection or metric command opened the final test or challenge text. These are synthetic row-classification diagnostics, not protection guarantees.

## Results at the default scratch threshold

P/R are precision/recall. Counts are TP, FP, FN, TN. The baseline mapping is row label to detection category; those labels do not carry gold offsets.

| Information type | Deterministic P / R | Baseline TP / FP / FN / TN | Scratch P / R at 0.5 | Scratch TP / FP / FN / TN |
|---|---:|---:|---:|---:|
| Direct identifier | 41.1% / 52.3% | 183 / 262 / 167 / 2,194 | 49.5% / 65.7% | 230 / 235 / 120 / 2,221 |
| Person name | 59.7% / 25.2% | 89 / 60 / 264 / 2,393 | 100.0% / 24.4% | 86 / 0 / 267 / 2,453 |
| Grade linked to person | 0.0% / 0.0% | 0 / 0 / 350 / 2,456 | 30.3% / 74.9% | 262 / 602 / 88 / 1,854 |
| Medical or psychopedagogical | 100.0% / 58.6% | 205 / 0 / 145 / 2,456 | 30.8% / 100.0% | 350 / 786 / 0 / 1,670 |
| Family relationship | 0.0% / 0.0% | 0 / 0 / 351 / 2,455 | 77.5% / 100.0% | 351 / 102 / 0 / 2,353 |
| Indirect identifier | 0.0% / 0.0% | 0 / 0 / 350 / 2,456 | 23.4% / 100.0% | 350 / 1,146 / 0 / 1,310 |
| Address | 100.0% / 80.0% | 280 / 0 / 70 / 2,456 | 46.1% / 76.9% | 269 / 314 / 81 / 2,142 |

The scratch revision removes character trigrams and uses word and word-bigram features. On the same validation split at threshold 0.5, name recall changed from 0.3% to 24.4%; this remains poor. The model's name precision is 100% only at the cost of 267 missed positive rows. Its 100% recall on several other classes comes with large false-positive counts. It is not suitable as a protective model.

## Entity recognition versus contextual privacy classification

These are different tasks and must not be merged into one score:

- **NER/span recognition** asks which source-text offsets are person names or other entities. The runtime detector can emit spans; scratch emits no spans at all.
- **Contextual privacy classification** asks whether a whole text concerns a student record, health, family relations, indirect identification, or a privacy context. The training rows contain labels for this task.

The generated train and validation rows contain no human-annotated gold spans. Therefore span precision, recall, F1, exact-boundary accuracy, and entity-level false negatives cannot be computed. The supportable diagnostic is only that the baseline emitted at least one `person_name` span in 89 of 353 rows labeled `person_name` (100 spans total). This is **not** a NER recall estimate: a row label does not identify the name offsets or even assert that each row has exactly one mention.

For the 353 name-positive validation rows, a lexical diagnostic found 89 with explicit role cues such as “estudiante” or “docente”, 264 without those role cues but with a two-word capitalized sequence, and zero with neither cue. The baseline emitted name spans for the 89 rows with explicit role cues and missed the remaining 264. Its general two-capitalized-token rule only runs when a separate, narrow school-context vocabulary matches; words such as “inscripción” and “nómina” in the synthetic examples are not part of that gate. This explains the row-level miss pattern, but it does not verify span boundaries.

The contextual category misses are separate from name extraction. On validation, the current deterministic rule mapping missed all 350 `grade_linked`, 351 `family_relationship`, and 350 `indirect_identifier` rows. Examples of lexical coverage gaps include “calificada”/“calificación” and standalone “nota” not matching the small academic-record cue set; family forms such as “la familia del registro” not matching the selected kinship phrases; and combinations of district, travel, competition, and school context not matching the detector's narrow school-name-plus-group pattern. These are gaps in contextual rules, not evidence that a NER model should solve them.

The scratch classifier's former character trigrams added spellings of training entities as features even though entity values are reserved across splits. The classifier learned lexical artifacts that could not transfer to validation entities. Removing character trigrams improved generalization in some classes, but the model remains sensitive to phrase/template distributions and poorly calibrated. It also has no mechanism to locate or redact the sensitive span.

## Validation-only threshold exploration

The scratch script selects each sensitive information-type threshold independently to maximize recall subject to a false-positive rate no greater than 5% on validation rows labeled `informationTypes: none`. It also measures the union of these predictions on the same innocuous rows: **42 / 352 (11.9%)** rows received at least one sensitive prediction. Thus the per-label caps do not satisfy the proposed 5% overall false-block objective. This union is a conservative proxy based on category predictions, not a measured end-to-end policy block rate. For `person_name`, the selected threshold was `1.9685e-7`: 176 TP, 177 FN, 1 FP and 351 TN among 352 clearly innocuous rows (49.9% recall; 0.28% per-label false-positive rate). These figures are threshold-selection diagnostics, not independent estimates: the thresholds and their summary use the same validation split and generator labels. Lowering the name threshold still misses half of generated positives.

The scratch model is not wired into Chispa or the runtime package. These thresholds do not change runtime policy and should not be interpreted as deployment-ready values.

## Pretrained Spanish NER candidate

`PlanTL-GOB-ES/roberta-base-bne-capitel-ner-plus` was reviewed as a candidate but was **not downloaded or run**. Its model card lists Apache-2.0 for the fine-tuned weights and describes NER labels PER/LOC/ORG/OTH. The underlying BNE pretraining corpus is described as a 570 GB / 135 billion-token subset of a 59 TB web archive. BNE states the corpus is not public-domain or generally internet-accessible and access is through institutional participation in PlanTL. CAPITEL's official description says its news corpora were obtained through agreements with media providers; redistributable data licensing was not verified.

Thus the weight license alone is insufficient to establish an eligible training-data provenance. This is **not** a conclusion that use is legally incompatible; its data rights and training-data license remain unverified. The model card lists a PyTorch checkpoint around 473.35 MB plus tokenizer, with a listed total around 476.06 MB; these figures are not independently measured. A third-party ONNX conversion listing around 625 MB was not verified and is not a smaller or reviewed option. The published usage targets Transformers/PyTorch, so browser execution would need a separate conversion/runtime evaluation. No candidate passed the current provenance gate, and no pretrained metric is reported.

Sources: [CAPITEL NER model card](https://huggingface.co/PlanTL-GOB-ES/roberta-base-bne-capitel-ner-plus), [BNE note on rights and access to its Web Archive](https://bne.es/es/noticias/bne-lleva-diez-anos-guardando-dominios-es-este-ano-han-superado-28-millones-700-000-mas-2024), [PlanTL description of CAPITEL and its news corpus](https://plantl.digital.gob.es/tecnologias-lenguaje/comunicacion-formacion/listado-noticias/iberlef-y-corpus-capitel), [CAPITEL corpus acquisition notes](https://plantl.digital.gob.es/content/dam/plantl/tecnologias-lenguaje/comunicacion-formacion/eventos-infoday-2019/aspectos-destacados/corpus-anotado-Jordi-Porta.pdf).

## Runtime and artifact size

| Approach | Artifact size | Warm p95 for 2,000 characters | Process RSS snapshot |
|---|---:|---:|---:|
| Deterministic baseline | Separate model size not applicable; bundle size not measured | 16.81 ms | 97,509,376 bytes |
| Scratch word/bigram model | 7,238,723-byte JSON weights, generated outside the package | 0.40 ms | 126,160,896 bytes |
| Pretrained candidate | Not run | Not measured | Not measured |

Measurements used Node 22.22.2 on Linux x64, after warmup, with 100 measured iterations on synthetic text. RSS is a process snapshot, not peak or incremental model memory. It is not a mobile measurement. No Safari/iPhone or Android device, cold load, battery, browser inference, or WASM/ONNX runtime was measured. There is no technical case to add ONNX/WASM yet: no eligible pretrained model or model artifact is being shipped.

## Human review status and limits

`training/src/review-spans.mjs` provides a manual terminal workflow on train/validation rows. It displays synthetic text locally, asks a person to enter row labels and explicit UTF-16 offsets, and records only row ID, self-asserted reviewer ID, labels, offsets, and timestamp. It does not display generator labels to the annotator and generated data is never marked reviewed. Reviewer IDs are not authenticated. No actual human review has been performed, so there is no independent evaluation result yet. The intended 0 FN / at least 300 independently labeled examples per critical category and at most 5% false blocks on clearly innocuous examples remain proposed acceptance criteria, not an immediate sampling requirement or a guarantee.

No categories are validated. Synthetic row labels, validation threshold selection, and baseline reanalysis do not establish detection coverage or sanitization effectiveness. The test set remains sealed pending a definitive, approved protocol and an eligible candidate.
