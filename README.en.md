<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Chispa Shield logo" width="280" />
</p>

<p align="center"><a href="README.md">Español</a> · <span>English</span></p>

# Chispa Shield

### What information do we share when we use AI?

On October 14 and 15, 2026, we took part in **EduIA Conf**, organized by Ceibal. We went to talk about the possibilities of AI in education, but came back thinking about its risks too.

In several conversations, one concern came up: what happens to the information we share when we use AI?

In school work, documents used to prepare a lesson can include students' names, national ID numbers, or grades. We wondered whether we could detect some of that information before an application sent it to another service. Privacy should not depend only on each person remembering to inspect every file; the tools also need safeguards.

We are Chispa Shield's three creators: Rodrigo Rodríguez, Belén Viana, and Felicia Millán, 17-year-old students from Artigas, Uruguay. Rodrigo focused mainly on code implementation; Belén and Felicia worked on ideation, research, execution, and development. These are different responsibilities within the same project.

That question led us to research and try ideas. In [How We Built It](HOW_WE_BUILT_IT.md), we describe what worked, what we learned, and what we have not been able to solve.

*Chispa Shield is a project by the Chispa team. Our participation in EduIA Conf does not imply Ceibal's endorsement or validation.*

Chispa Shield is an experimental TypeScript engine that analyzes content locally and, in some cases, creates a modified copy or blocks processing. We want to share what we have learned while being clear about the problems we have not solved yet.

> **Experimental status:** `validated: false` · `transmittable: false`. It can miss sensitive data and is not validated for processing real personal data or authorizing transmission. No result—original or processed—authorizes sending or storing the content. Photographs remain blocked.

## A real Lab test

This screenshot shows a local run of the real APIs with fictional text. The output is experimental; it does not show that the engine detects every sensitive value or that processed text is safe to share.

![Real Chispa Shield Lab comparison: fictional text before analysis and the experimental result afterward](screenshots/text-before-after.png)

Other real Lab outcomes include a blocked fictional school record, a blocked medical PDF, and a blocked photograph. The photo-blocking capture uses an AI-generated classroom scene as a local example input; the team confirms it does not depict real people. The engine does not run visual detection: the API applies the blocking policy. The image is not evidence of face protection.

<p>
  <img src="screenshots/csv-blocked.png" alt="Chispa Shield Lab blocks a fictional CSV containing school grades" width="600" />
  <img src="screenshots/photo-blocked.png" alt="Chispa Shield Lab blocks a photograph because visual protection is not validated" width="600" />
</p>

You can also see the [real block for a fictional medical PDF](screenshots/pdf-blocked.png).

## What it does today

| Content | Current status |
|---|---|
| Text | Experimental analysis and sanitization with deterministic detectors and contextual heuristics. Measured false negatives remain. |
| TXT and CSV | Local reading and processing with limits. School or medical records may be blocked by policy. |
| PDF | Experimental path for a narrow subset. Scans, uncertain OCR, layer mismatches, and unsupported structures are blocked. |
| Photographs | Blocked for transmission. Face and head detection are not validated. |
| Other formats | DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF, and unknown formats are blocked by the engine routes that receive them. |

The core has no mandatory dependency on Firebase or AI services. Optional PDF/OCR resources are staged locally; processing does not download them from a CDN. This does not prove that every integration is network-silent: traffic must be checked for each application that uses it.

## Try it from the repository root

Node.js 22.12 or later is required. From a Chispa Shield checkout:

```sh
npm ci
npm run check
npm run example
```

`npm run example` runs a synthetic example of analysis and in-memory pseudonymization. Its output is not permission to share content.

To open the local Lab:

```sh
npm run lab
```

Then visit `http://127.0.0.1:4179`. The Lab uses the package's real APIs and does not persist or transmit demonstration text or files. To build it and run the Chromium checks:

```sh
npm run lab:build
npm run lab:test
```

The Lab demonstrates selected paths; it does not establish general coverage or validate behavior on physical mobile devices.

## How it is put together

- **Text core:** normalization, limited detection, risk evaluation, policies, and sanitization.
- **Files:** local TXT and CSV analyzers and an experimental browser PDF processor.
- **Optional modules:** OCR and experimental visual tools. Images remain blocked; these modules do not enable transmission.
- **Integration:** applications using Shield must add their own output gates and validate again on the backend. An `analyzed` or `sanitized` result is not permission to send content.

See the [architecture](docs/ARCHITECTURE.en.md), [API](docs/API.en.md), and [threat model](THREAT_MODEL.en.md) for details and assumptions.

## What we measured and what remains

The contextual sprint compared two engine versions on reserved synthetic texts. The candidate covered more sensitive cases under that evaluation's criterion, but allowed examples labelled for blocking. The team generated the labels, and the exact evaluation cannot be rerun from this repository. See the [sprint results (Spanish)](training/context-sprint/RESULTS.md) for counts and limits.

The historical Phase 8 report records missed names, health information, family relationships, and indirect identifiers, as well as examples the policy allowed. The [historical report (Spanish)](benchmarks/PHASE8_REPORT.md) preserves those results; a [rerun with the current code (Spanish)](benchmarks/PHASE8_CURRENT_REPORT.md) uses the same 35 cases and is not an independent evaluation. Both datasets are synthetic and do not estimate performance on real documents.

YuNet, MODNet, and HOG image tests are historical experiments, but their images, annotations, and scripts are not in this repository, so their metrics cannot be reproduced from this tree. They do not establish face or head coverage. Photographs remain blocked, PDF support is narrow, and OCR uncertainty blocks. Chispa routes such as Portfolio and Corrector are not comprehensively covered by Shield. See [limitations (Spanish)](LIMITATIONS.md) and the [threat model](THREAT_MODEL.en.md).

## Documentation

- [API](docs/API.en.md) · [Architecture](docs/ARCHITECTURE.en.md) · [Threat model](THREAT_MODEL.en.md)
- [Known limitations](LIMITATIONS.en.md) · [Progress and results (Spanish)](docs/PROGRESO.md) · [Phase 8 benchmarks](benchmarks/PHASE8_REPORT.md)
- [Lab and captures (Spanish)](lab/README.md) · [Capture provenance (Spanish)](screenshots/README.md)
- [How We Built It](HOW_WE_BUILT_IT.md) · [Credits in English](CREDITS.en.md)
- [License and asset inventory (Spanish)](LICENSES.md) · [License decision (Spanish)](docs/LICENSE_REVIEW.md)
- [Credits (Spanish)](CREDITS.md) · [Trademarks (Spanish)](TRADEMARKS.md) · [Visual identity (Spanish)](branding/ASSETS.md)
- [Contributing](CONTRIBUTING.en.md) · [Security](SECURITY.en.md)
- [README en español](README.md)

## Team and attribution

Our chosen public attribution is **Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** The three of us share the rights to the original software. Ta! Soluciones Digitales is the trade name under which we develop projects. See [Credits](CREDITS.en.md).

**License:** original Chispa Shield software is under [Apache License 2.0](LICENSE), with rights shared by Rodrigo Rodríguez, Belén Viana, and Felicia Millán. The license does not grant rights to names or logos: see [NOTICE](NOTICE), [trademarks](TRADEMARKS.md), and the [third-party inventory](LICENSES.md). The package remains `private: true` to prevent accidental npm publishing; this does not change its license or the repository's visibility.
