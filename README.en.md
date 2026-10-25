<p align="center">
  <img src="branding/chispa-shield-completo.svg" alt="Chispa Shield logo" width="280" />
</p>

<p align="center"><a href="README.md">Español</a> · <span>English</span></p>

# Chispa Shield

### What information do we share when we use AI?

On October 14 and 15, 2026, we took part in **EduIA Conf**, organized by Ceibal. We went to talk about the possibilities of AI in education, but came back thinking about its risks too.

In several conversations, one concern came up: what happens to the information we share when we use AI?

In school work, documents used to prepare a lesson can include students' names, national ID numbers, or grades. We wondered whether we could detect some of that information before an application sent it to another service. Privacy should not depend only on each person remembering to inspect every file; the tools also need safeguards.

We are Chispa Shield's three creators: Rodrigo Rodríguez, Belén Viana, and Felicia Millán, students from Artigas, Uruguay. Rodrigo focused mainly on code implementation; Belén and Felicia worked on ideation, research, execution, and development. These are different responsibilities within the same project.

That question led us to research and try ideas. In [How We Built It](HOW_WE_BUILT_IT.md), we describe what worked, what we learned, and what we have not been able to solve.

*Note: Chispa Shield is an independent initiative by the Chispa team. Our participation in EduIA Conf does not imply Ceibal's endorsement or validation.*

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

**October 25 — new contextual evaluation.** On the same reserved set of 110 synthetic texts, the PR #5-based engine covered **24 of 80 sensitive cases (30%)**, while the PR #6 candidate covered **69 of 80 (86.25%)**, according to this experiment's detector-and-policy criteria. This improvement does not eliminate errors: the candidate **failed to block 5 of 30 critical cases**, and family relationships remained difficult (4 of 10 identified). The labels were not independently reviewed by people, and these figures **do not establish protection for real personal data**. We recorded the method, failures, runtime trade-offs, and compared versions in **[How Chispa Shield has evolved (Spanish)](docs/PROGRESO.md)**.

The following paragraph covers a **different, earlier experiment**; its percentages are not directly comparable to the October 25 sprint.

The Phase 8 evaluation used a 35-case synthetic diagnostic set prepared by the team for that evaluation; it was not independently reviewed by people. On that set, exact-span name detection had 4 true positives and 5 false negatives (44.4% recall); health detection had 1 true positive and 3 false negatives (25% recall). Contextual checks missed both family-relation and both indirect-identifier cases. Policy allowed 4 of 8 cases labelled for blocking and 3 of 14 labelled for sanitization.

These are results from one small set, not estimates of performance on real documents. We do not provide a single “effectiveness” score. The [benchmark report (Spanish)](benchmarks/PHASE8_REPORT.md) explains the method, counts, and limitations.

Visual protection is also unvalidated: YuNet, MODNet, and HOG experiments do not establish face or head coverage in real photos. PDF support is narrow, and OCR uncertainty blocks. Chispa also has routes such as Portfolio and Corrector that are not comprehensively covered by Shield. The [threat model](THREAT_MODEL.en.md) also lists risks such as modified clients, browser extensions, and contextual re-identification.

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

Our chosen public attribution is **Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.** See [Credits](CREDITS.en.md) for the contribution description and the distinction between project credit and legal ownership.

Ta! Soluciones Digitales is the commercial name under which we develop projects ([tahecho.uy](https://tahecho.uy)); we do not present it as the legal owner of the code on that basis alone. The information available to us does not record an assignment of rights to that trade name. All three creators confirmed joint ownership of the project software; see the [attribution review (Spanish)](docs/ATTRIBUTION_REVIEW.md).

**License:** original Chispa Shield source code and original documentation are released under [Apache License 2.0](LICENSE), with rights jointly held by Rodrigo Rodríguez, Belén Viana, and Felicia Millán. The software license does not grant rights to the names or logos: see [NOTICE](NOTICE), [trademarks](TRADEMARKS.md), and the [third-party inventory](LICENSES.md). Publishing the source code for study and contributions **does not** mean Shield is ready to protect real personal data. `validated: false` and `transmittable: false` remain in force. `private: true` prevents accidental npm publishing; it does not control GitHub repository visibility.
