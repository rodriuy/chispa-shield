<p><a href="CONTRIBUTING.md">Español</a> · <span>English</span></p>

# Contributing

Thank you for considering a contribution. Chispa Shield is experimental privacy software, so changes must preserve explicit failure and blocking behavior and must not overstate what tests prove.

## Before opening a change

- Check [`LIMITATIONS.en.md`](LIMITATIONS.en.md), [`THREAT_MODEL.en.md`](THREAT_MODEL.en.md), and the current [benchmark report (Spanish)](benchmarks/PHASE8_REPORT.md).
- Keep changes within the existing package boundary. The core must not import Chispa application code, Firebase, or AI providers.
- Use synthetic fixtures or assets with documented, compatible licenses. Never contribute real conversations, student records, private educational documents, credentials, or production logs.
- Record the provenance and license of each new dependency, model, dataset, or visual asset in [`LICENSES.md` (Spanish)](LICENSES.md) as part of the same change.
- Do not add model weights or datasets whose redistribution rights are unresolved.

## Development checks

From this package directory:

```sh
npm ci
npm run check
npm run benchmark:node
npm run verify:clean-install
```

The local Lab checks require the Playwright Chromium browser and stage local PDF/OCR assets from the pinned dependencies. Run `npm run lab:test` to verify its flows and network guard. The private monorepository integration suite is not included in this standalone checkout. If an environment cannot run a check, state that explicitly; do not report it as passing.

## Language and code identifiers

Spanish is the project's primary language for explanations and documentation. Internal variable names and comments may be in Spanish when that makes the logic clearer; renaming code simply to appear more authentic is not necessary. Public exported functions, types, JSON properties, and status codes remain in English because they are part of the existing TypeScript library contract. Any future public API rename must be a versioned compatibility migration, not a cosmetic refactor.

## Security and privacy requirements

- A detector result or sanitized candidate is not a transmission approval. Keep `transmittable: false` and preserve the package's blocking behavior.
- Do not weaken thresholds or alter benchmark labels to make a demonstration or score look better.
- Report entity detection, contextual classification, policy action, and sanitization effectiveness separately.
- Keep source content out of logs, exceptions, benchmark output, and telemetry. Use synthetic witness strings for leak tests.
- Re-analysis by the same detector is not independent evidence that a candidate contains no sensitive information.
- Add regression tests for any corrected defect and describe remaining false negatives and unsupported inputs.

## Review and contribution process

Explain the problem, scope, test commands and actual outcomes, license/provenance changes, and remaining limitations. Do not claim independent review unless a separate reviewer actually performed it. The project's original code is licensed under Apache License 2.0. Contributors must confirm that they have the rights to share their work under compatible terms and preserve applicable third-party notices. A contribution does not validate personal-data protection.
