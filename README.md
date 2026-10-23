<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Chispa Shield" width="210" />
</p>

# Chispa Shield

**A local-first privacy analysis and sanitization experiment for text and selected documents.** Chispa Shield was started inside Chispa, an educational platform, to explore how an application can inspect user-provided content on-device before it reaches another service. The current package is an experimental engineering baseline—not a privacy guarantee, compliance tool, or authorization to transmit content.

> **Status:** `validated: false`. No result from this package authorizes sending or storing the original or processed content. `transmittable` remains `false`. Image processing is blocked for transmission. This experimental project is not validated for real personal data.

## Project attribution

**Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** The team reports that Rodrigo led most programming, while Felicia and Belén contributed to ideation, research, execution, and development. This is a project credit, not a copyright ownership statement. The legal holder of all contributions, including any rights held by TA Soluciones Digitales or another party, is still being confirmed. See [credits](CREDITS.md), [license review](docs/LICENSE_REVIEW.md), and [brand policy](TRADEMARKS.md).

## What it does today

- A TypeScript text core shared by Node.js and browsers, with no mandatory runtime dependency on Firebase, an AI provider, or a remote recognition API.
- Deterministic recognition for a limited set of identifiers and a small Spanish contextual heuristic. The contextual baseline has substantial measured misses.
- Explicit analysis outcomes and policy decisions. Unsupported, failed, uncertain, and policy-blocked content must stay blocked by an integrating application.
- TXT and CSV parsing and local candidate sanitization, within documented size and structure limits.
- An experimental browser-only PDF path for a narrow set of text-only pages. Scans, images, drawings, OCR uncertainty, extraction/OCR disagreement, and other unsupported structures block.
- Chispa Shield Lab, a local-only demonstration of the actual package APIs. The Lab is not production integration and does not enable network transmission.

Images are unsupported for transmission. Experimental OCR and YuNet helpers do not provide an approved image artifact. DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF, and unknown formats block.

## Important limits

The Phase 8 synthetic diagnostic suite contained 35 engineering-authored cases; it was not independently reviewed by humans and is not representative of real-world prevalence. On that fixture, exact-span person-name detection had 4 true positives, 1 false positive, and 5 false negatives (precision 80.0%, recall 44.4%, F1 57.1%). Health exact-span detection had 1 true positive and 3 false negatives (25% recall). The contextual case-level checks missed both family-relation and both indirect-identifier cases in the fixture. Policy allowed 4 of 8 cases labeled for blocking and 3 of 14 cases labeled for sanitization. These are diagnostic counts on a small synthetic set, not general performance estimates. See the [Phase 8 report](benchmarks/PHASE8_REPORT.md) and [known limitations](LIMITATIONS.md).

The visual experiments are also not validated for protection. YuNet, MODNet, and the HOG prototype used different tasks, datasets, and annotation methods; their metrics cannot be ranked directly. Face/head coverage is insufficiently established and photographs remain blocked. The Chispa application has routes beyond the chat—such as Portfolio and Corrector—that are not comprehensively protected. The [threat model](THREAT_MODEL.md) describes risks outside this package, including modified clients, extensions, indirect re-identification, and data already sent or stored.

## Installation and package status

This checkout is **not currently distributable from a package registry**: `package.json` sets `private: true` and `license: UNLICENSED`. `LICENSE-APACHE-2.0.proposed` is an unmodified license draft for owner review, not an operative license. Apache-2.0 is the team's choice, conditional on verifying rights and authorization for every contribution, including possible rights held by TA Soluciones Digitales. The project credit above does not establish copyright ownership. Brand permissions are separate and remain subject to confirmation by the relevant rights holder. Do not publish, mirror, or treat the package as licensed for reuse until those decisions and the final export/security review are resolved.

For a standalone source checkout, enter this directory and install its lockfile:

```sh
cd open-source/chispa-shield
npm ci
npm run check
npm run example
```

The tested development baseline is Node.js 22.12 or newer. The text core is also browser-compatible TypeScript/ESM; the optional document and OCR adapters require modern browser APIs and locally staged assets. No physical iOS/Android compatibility claim is made.

This is a local source checkout, not a registry installation. The clean-consumer smoke test packs the allowlisted package into a temporary tarball and installs it into an empty consumer with npm's offline mode: `npm run verify:clean-install`. See `docs/API.md` for optional browser peers and local assets. Browser PDF/OCR features require explicitly staged same-origin resources; the package does not download them at runtime.

## Minimal text example

The example below calls the real analysis and sanitization APIs. Its output is local experimental text, **not permission to send it**:

```ts
import {
  analyzeText,
  createMemoryPseudonymMap,
  createPolicy,
  sanitize,
} from './dist/index.js'

const input = 'Contacto ficticio: demo@example.org'
const policy = createPolicy()
const analysis = await analyzeText(input, { policy })

if (analysis.status !== 'analyzed' || analysis.risk?.action === 'block') {
  throw new Error('Content remains blocked')
}

const pseudonyms = createMemoryPseudonymMap()
try {
  const result = await sanitize(input, analysis.detections, policy, {
    mode: 'marker',
    pseudonyms,
  })
  if (result.status !== 'sanitized') throw new Error('Sanitization failed')
  console.log(result.text) // Inspect locally; this is not a transmission approval.
} finally {
  pseudonyms.destroy()
}
```

The repository's Node example can be run with:

```sh
npm --prefix open-source/chispa-shield run example
```

The current sample's heuristic result is not a performance claim. Applications must independently enforce server-side validation before storage/provider calls and must never trust a client assertion that content was scanned.

## Run Chispa Shield Lab

From this directory:

```sh
npm run lab
```

Open `http://127.0.0.1:4179`. It demonstrates real text, TXT/CSV/PDF, and image API outcomes using synthetic content. PDF and image flows may block; do not change thresholds to make a demo pass. A downloadable document, when shown, is an experimental local candidate and still not authorized for sharing sensitive data. The Lab source is part of this project repository; it is excluded from the small npm runtime tarball. `npm run lab:build` builds it, and `npm run lab:test` runs the local Chromium browser checks.

### Actual Lab captures

These are authentic Playwright captures from the running Lab using synthetic fixtures. The PDF image shows the experimental local candidate produced by the real PDF path; the image and medical PDF examples show real policy blocks. They are not a general performance or privacy guarantee.

| Text before and after | CSV candidate | PDF candidate | Photo blocked |
|---|---|---|---|
| ![Actual local text comparison](screenshots/text-before-after.png) | ![Actual local CSV comparison](screenshots/csv-before-after.png) | ![Actual local PDF result](screenshots/pdf-result.png) | ![Actual image policy block](screenshots/photo-blocked.png) |

See [`screenshots/README.md`](screenshots/README.md) for capture provenance and interpretation. The Lab now uses the selected Chispa Shield vector identity; see [`branding/ASSETS.md`](branding/ASSETS.md) for provenance and rights status.

Additional captures include [the home screen](screenshots/home.png), [blocked school CSV](screenshots/csv-blocked.png), [blocked medical PDF](screenshots/pdf-blocked.png), and a [1280×720 desktop view](screenshots/desktop-1280x720.png).

## Tests and benchmarks

From this directory:

```sh
npm run check
npm run benchmark:node
npm run verify:clean-install
npm run lab:test
```

`check` runs import-boundary checks, TypeScript build, and package tests. `benchmark:node` regenerates only the synthetic Node diagnostic slice; it does not reproduce the complete Chispa integration suite. `lab:test` verifies the Lab's local Chromium flows and blocks external HTTP/WebSocket requests. The private Chispa checks for chat gates and route inventory are not in this standalone package. Browser emulation is not a physical iPhone/Android test. Full protocol, counts, environment, and caveats are in [`benchmarks/PHASE8_REPORT.md`](benchmarks/PHASE8_REPORT.md).

## Local processing and network behavior

The core does not intentionally make network requests. Optional PDF/OCR assets must be staged and hosted by the integrating application from a reviewed same-origin location. Same-origin hosting alone does not prove that all code is network-silent; use a restrictive Content Security Policy and inspect browser traffic. The Phase 8 Lab harness observed no external HTTP or WebSocket requests in its tested Chromium and desktop WebKit runs, but it did not start backend Functions or capture Firestore WebChannel/Storage traffic.

## Documentation

- [Public API](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Threat model](THREAT_MODEL.md)
- [Known limitations](LIMITATIONS.md)
- [Dependency and asset license inventory](LICENSES.md)
- [Project license decision record](docs/LICENSE_REVIEW.md)
- [Rights-holder and attribution confirmation](docs/ATTRIBUTION_REVIEW.md)
- [Project credits](CREDITS.md)
- [Name and mark policy](TRADEMARKS.md)
- [Brand assets and provenance](branding/ASSETS.md)
- [Phase 8 benchmark report](benchmarks/PHASE8_REPORT.md)
- [Spanish README](README.es.md)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before proposing changes. Contributions must use synthetic or appropriately licensed fixtures, must not weaken blocking behavior to improve a demo, and must report detection and sanitization separately. The project license and copyright holder remain pending confirmation.
