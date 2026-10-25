<p><a href="COMO_LO_HICIMOS.md">Español</a> · <span>English</span></p>

# How We Built It: Questions, Tests, and Limits

## From a conversation to a question

On October 14 and 15, 2026, we attended EduIA Conf, organized by Ceibal. We went to discuss what artificial intelligence could bring to education. But another concern came up in several conversations: **what happens to the information we share when we use it?**

Imagine a teacher using an AI tool to prepare a lesson. Their document might contain students' names, national ID numbers, grades, or other personal information. Keeping that information private should not depend only on someone remembering to check every file. Our tools should help, too.

That led us to a question: **could we recognize some of that information on the device, before it reaches another service?** We started researching, trying different approaches, and building an engine that others could study and reuse. Along the way, we ran into problems we could not solve and chose to document them rather than hide them.

Chispa Shield is an independent initiative by the Chispa team. Ceibal organized the event where these conversations took place, but did not develop or validate the project.

## Three things we learned from testing

The following findings come from experiments with fictional data. They are not an independent evaluation and do not establish that Shield can protect real personal information.

### Context leaves gaps that a rule may miss

Recognizing a national ID number in a familiar format is different from noticing that a sentence about someone's family—or several details taken together—might identify a student. To explore that difference, we tested our rules against synthetic examples and found important gaps.

The Phase 8 benchmark contained 35 synthetic cases prepared by the team for that evaluation; they were not independently reviewed. Exact-span name detection had 4 true positives, 1 false positive, and 5 false negatives: 44.4% recall. Health detection had 1 true positive and 3 false negatives: 25% recall. Context rules missed both family-relation cases and both indirect-identifier cases. The policy allowed 4 of 8 cases labeled for blocking and 3 of 14 labeled for sanitization.

When we inspected those cases, the contextual signals needed by risk evaluation had not been emitted; a policy cannot block a category the detector did not report. This explains this sample, not every kind of text. That is why `transmittable: false` remains in effect and the false negatives stay visible in the [Phase 8 report](benchmarks/PHASE8_REPORT.md).

We also investigated a contextual classifier trained from scratch and a pretrained Spanish NER model. The scratch model remains experimental, and its synthetic validation results were insufficient. We did not download or run the pretrained model because we could not verify the provenance and rights of its training data. Full results are in [Training results](training/RESULTS.md); no exploratory model is presented as a validated part of the engine.

### Columns matter, but they do not solve all interpretation

For CSV, analyzing headers and rows lets the shared text engine use context from columns such as “Student” and “Grade.” Synthetic tests check some blocks for school tables and cases where row context identifies a name missed by isolated cell analysis. This demonstrates those test paths, not coverage of every real spreadsheet.

For PDF, we tested a narrower path. It compares extractable text with OCR and reconstructs certain accepted documents from rasterized pages. Scans, graphics, unsupported structures, uncertain OCR, and layer disagreement are blocked. Reconstruction can remove hidden objects from the original, but it cannot repair data the detector missed. The [limitations](LIMITATIONS.en.md) describe these cases and why a local output does not authorize sharing the file.

### Covering more area is not always better protection

We tested local face detection with YuNet and compared ONNX Runtime Web with OpenCV on identical pixels. Agreement between implementations does not measure how many faces they find against an independent reference. The eight development panels had full-head boxes but no separately reviewed visible-face boxes.

A 5.15× expansion covered all 18 head boxes on those panels, but hid 72.32% of the pixels on average. That visual cost was not acceptable, and the panels had already been reused during development. These experiments do not show coverage on real photographs. The image API therefore still blocks and does not provide a “protected” copy. Counts and other limits are in [Known limitations](LIMITATIONS.en.md).

## Tools and human decisions

We used AI assistants to support programming and documentation tasks. We also generated some visual assets with AI, including the Lab classroom scene. The team defined the problem and scope, chose which approaches to try, and decided to keep blocking content when tests did not provide enough evidence. We did not measure percentages of code written by people or tools, and using assistants does not count as independent human review.

Automated tests help check specific paths. A green CI run does not prove complete detection, privacy on real data, or authorization to transmit. The package remains `validated: false` and `transmittable: false`.

## Where to find the details

- [Credits in English](CREDITS.en.md) and [rights review (Spanish)](docs/ATTRIBUTION_REVIEW.md)
- [Architecture](docs/ARCHITECTURE.en.md), [API](docs/API.en.md), and [threat model](THREAT_MODEL.en.md)
- [Phase 8 benchmark](benchmarks/PHASE8_REPORT.md), [training results](training/RESULTS.md), and [limitations](LIMITATIONS.en.md)
