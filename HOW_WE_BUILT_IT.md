<p><a href="COMO_LO_HICIMOS.md">Español</a> · <span>English</span></p>

# How we built Chispa Shield

## From a conversation to a question

On October 14 and 15, 2026, we attended EduIA Conf, organized by Ceibal. We went to talk about what AI could bring to education and came back thinking about the information we share when we use it.

A document used to prepare a lesson can contain students' names, national ID numbers, or grades. We wondered whether we could detect some of that information on the device before it reached another service. Chispa Shield grew out of that question. Ceibal organized the event but did not develop or validate this project.

## What testing taught us

### Recognizing a format is not the same as understanding context

National ID numbers in a recognizable format were easier to detect than names, health details, family relationships, or combinations of attributes that identify someone indirectly. In a 35-text synthetic diagnostic, policy allowed 4 of 8 examples the team had labelled for blocking. The [Phase 8 report (Spanish)](benchmarks/PHASE8_REPORT.md) contains the misses and method.

We later compared two engine versions on another reserved synthetic set. The candidate covered more sensitive cases under that experiment's criterion, but still allowed cases labelled for blocking. The team generated the labels; they were not independently reviewed. The reserved texts are not in this repository. Full results are in the [context sprint report (Spanish)](training/context-sprint/RESULTS.md).

### Sanitizing a file does not validate detection

TXT and CSV reuse the text engine. Accepted PDFs are rebuilt from rasterized pages, then checked for structural remnants and witness strings. That can verify a test artifact, but it cannot find text that OCR or the recognizer never detected. PDF support is therefore narrow: scans, uncertain OCR, and unsupported structures are blocked. See [known limitations](LIMITATIONS.en.md).

### Two detectors can agree and still miss faces

We compared YuNet in ONNX Runtime Web and OpenCV on identical pixels. Similar boxes showed that both implementations ran the same model consistently; they did not measure how many faces it found against an independent reference. MODNet and HOG experiments also did not provide a basis for enabling photos. Their images, annotations, and scripts are absent from the current tree, so the historical visual results cannot be rerun from this repository. The image API still blocks. See [known limitations](LIMITATIONS.en.md) and the [Phase 8 report (Spanish)](benchmarks/PHASE8_REPORT.md).

## Tools and decisions

We used AI assistants to help with programming and documentation, and generated some visual assets with AI, including the Lab classroom scene. We did not measure what percentage of code was written by people or tools. The team made the decisions about scope, tests, and blocking; assistant use is not independent human review.

We keep `validated: false` in coverage entries and `transmittable: false` in results. An automated test can check a specific path; it cannot prove the engine detects every sensitive item.

## Review the work

- [Phase 8 benchmark (Spanish)](benchmarks/PHASE8_REPORT.md).
- [Context sprint results (Spanish)](training/context-sprint/RESULTS.md) and [method](training/context-sprint/README.md).
- [API](docs/API.en.md), [architecture](docs/ARCHITECTURE.en.md), and [threat model](THREAT_MODEL.en.md).
- [Credits](CREDITS.en.md) and [known limitations](LIMITATIONS.en.md).
