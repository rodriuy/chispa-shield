<p><a href="API.md">Español</a> · <span>English</span></p>

# API reference (current implementation)

## `analyzeText(text, options?)`

Asynchronously analyzes a string. `AnalysisResult.status` is `analyzed`, `blocked`, or `failed`; unsupported media uses `unsupported`. `supported`, `analyzed`, and `blocked` are explicit booleans. The type has no top-level `validated` field: each reported category in `coverage` has `validated: false`. `transmittable` is always the literal `false`: this package has no API that authorizes transmission. `status: "analyzed"` means only that the selected detectors completed; `risk.action: "allow"` means only that no emitted detection requested a stronger action. Neither result establishes absence of sensitive information or grants permission to send the input anywhere.

Detection offsets use UTF-16 indices into the original JavaScript string, and detections contain category, confidence, severity, source, subject, and reason codes/text without the matched value.

Options include a policy, contextual-analysis switch, configured identifier patterns, a post-analysis time budget, and limited caller context. Configured patterns are deliberately restricted to literals, character classes, `\d`/`\w`/`\s`, anchors, and at most one bounded repetition (maximum 64); arbitrary regex syntax is rejected to limit backtracking risk. At most 32 patterns are accepted. The synchronous JavaScript scan cannot be preempted mid-operation; if the measured duration exceeds `timeoutMs`, it returns `failed`/blocked after work completes. Applications must not treat that option as a real-time cancellation mechanism. `contextual: false` fails closed because the engine enforces a minimum set of contextual categories, including with manually constructed policies. The result remains experimental and non-transmittable. The current contextual implementation is heuristic, not a trained model, and coverage is not validated.

## `analyzeFile(file, options?)`

Accepts a browser `File`/`Blob`, `ArrayBuffer`, or `Uint8Array`. It identifies only TXT, CSV, and PDF from a matching extension/MIME declaration; PDF additionally requires a `%PDF-` signature. A declaration mismatch, unknown type, invalid encoding, or unsupported structure fails closed. There is no format fallback by guessing arbitrary bytes.

```ts
const result = await analyzeFile(file, { sanitizationMode: 'marker' })
if (result.status === 'sanitized' && result.sanitizedBytes) {
  // Store or inspect only in a local diagnostic flow; this is not transmission approval.
}
```

The result is a `FileAnalysisResult`, with `format`, `status`, `supported`, `analyzed`, `blocked`, `transmittable`, category-only `detections`, and file-relative `locations`. Errors contain codes and generic messages, never source excerpts. `transmittable` is always `false`, including when a sanitized byte candidate exists. A caller must not upload or send either the original or candidate as protected content.

### TXT

TXT accepts strict UTF-8 (with or without BOM) and BOM-marked UTF-16LE/BE. It rejects malformed encodings, NUL-containing binary input, files larger than 20 MiB, and decoded text longer than 20,000 UTF-16 code units. With `sanitizationMode`, it reuses `analyzeText` and `sanitize`, preserves the original encoding/BOM, and re-analyzes the output. Sensitive health, student-record, and indirect-identifier policy outcomes block. Otherwise, the result may include local candidate bytes.

### CSV

CSV parsing handles quoted cells, escaped quotes, embedded line breaks, and CRLF. It requires unique non-empty headers and consistent row widths. Limits are 20 MiB, 2,000 rows, 100 columns, 20,000 characters per cell, 20,000 analyzed cells, and a cooperative 10-second budget. Headers supply context to the existing text engine; name columns are analyzed as student/teacher names, and direct identifiers are analyzed with their header context. The current structural policy blocks student-plus-grade tables, health columns, and unrecognized identifier columns. It never relaxes the core policy to make a row pass. A sanitized candidate preserves row/column structure, but serializes CSV with comma delimiters and CRLF, so original quoting and line endings may change. Pseudonyms can stay consistent only while the caller retains the same in-memory map.

The contextual baseline remains `validated: false`; these file paths do not claim complete recall. CSV without a detected risk is still only analyzed, not approved for external transmission.

### PDF (experimental, browser only)

PDF requires optional `pdfjs-dist` and `pdf-lib` peers, a PDF.js worker hosted on the same origin, and the existing local Spanish Tesseract worker/core/language assets. Use `npm run stage:document-assets -- <public-directory>` for the PDF.js worker and `npm run stage:image-assets -- <public-directory>` for OCR assets. Both staging scripts copy locally installed files and write size/SHA-256 manifests; the package does not fetch runtime assets from a CDN. The host application must still enforce an appropriate Content Security Policy.

The processor extracts the text layer, runs local OCR on rendered pages, compares sensitive categories and mapped regions across layers, paints sensitive OCR regions solid black, and builds a new PDF from the resulting page pixels. An independent PDF.js parse checks page count, text layer, metadata, annotations, attachments, forms, JavaScript, and open actions; a pixel check verifies redaction rectangles before embedding. The new PDF has no original objects or hidden text layer.

Hard limits: 20 MiB input/output, 20 pages, 4 million rendered pixels per page, 20 million rendered pixels total, 20,000 extracted characters, and 60 seconds. The renderer accepts only a narrow text-only operator list. PDFs with images, graphics, scans, vector outlines, annotations, forms, attachments, scripts, encrypted/damaged input, text/OCR layer mismatch, low OCR confidence, missing local assets, or limit violations block. This deliberately blocks photos and scanned program PDFs until image and document protection are validated.

The current cross-layer match is diagnostic: it uses overlapping detections and mapped text/OCR boxes, not an independent semantic OCR oracle. OCR can miss readable text without returning a low-confidence word. Even when a candidate is produced, detector omissions remain possible, so `transmittable` remains false.

### Other formats and images

DOCX, XLSX, PPTX, audio, SVG, HEIC, GIF, and unknown types remain unsupported and blocked. `analyzeImage` also remains blocked; the image candidate pipeline is development-only and has no transmission-ready artifact.

## `analyzeImageTextLocally(file, options)` (experimental, development only)

This helper accepts bounded PNG/JPEG blobs in a browser and runs Spanish Tesseract OCR using worker, WebAssembly core, and language files explicitly hosted at a same-origin path supplied as `tesseractRoot`. It maps text-engine detections to OCR word boxes. The result does not include recognized text, but includes categories, offsets internal to the OCR text, and bounding boxes. OCR misses are possible. Confidence thresholds below 0.25 or above 1 are rejected. Caller-supplied byte and pixel limits are clamped to package hard caps.

This helper does not redact the image, remove metadata, detect faces, or verify an output image. `imageBlocked` is always true and `transmittable` always false. Callers must block the original image; no approval type or transmission-ready image is exposed. Unsupported formats and processing failures block. Do not call it from a production upload path.

The development-only `createLocalImageCandidate` pipeline exposes a non-content `ocrOutcome`: `unsupported`, `processing_error`, `uncertain`, `analysis_failed`, `sensitive_detected`, `policy_blocked`, or `analyzed_no_sensitive_text`. It also exposes only the safe OCR error code. `LOW_CONFIDENCE` maps to `uncertain` and `OCR_UNCERTAIN`; the pipeline stops before face detection and returns no image candidate. Every outcome remains blocked and non-transmittable. This status distinction is diagnostic and never permits proceeding with an incomplete OCR result.

The package's `stage:image-assets` script copies local runtime assets to an application public directory and writes a size/SHA-256 manifest. The browser test captures requests and blocks anything outside loopback. Asset staging and browser test do not establish privacy or OCR performance for all browsers or images. Integrators must serve reviewed assets from their own origin and apply a Content Security Policy that restricts worker and connection destinations; same-origin asset URLs alone do not restrict all network requests made by loaded code.

## `analyzeTextWithLocalModel(text, model, options?)`

This optional browser API runs the deterministic and heuristic analysis, then asks a caller-supplied contextual module to add detections in a Web Worker. It does not load a model by default. The module URL must be same-origin; load failure, invalid output, and timeout return a generic failed/blocked result. Deterministic detections remain in the combined result and cannot be removed by the model. Candidate spans are checked against the original JavaScript string.

Same-origin is only a check on the entry module URL. It does not prove that the module or its dependencies avoid external imports or requests. Only bundle and serve reviewed model code locally. No model weights, ONNX runtime, or WebAssembly model runtime is included. There are no browser quality or mobile performance claims for a trained model.

## `sanitize(input, detections, policy, options?)`

Supports marker replacement by default, pseudonym mode when a caller supplies an in-memory map, removal, and year generalization for detected birth dates. `sanitize` only checks that each supplied item has integer offsets within `input`; it does not validate the rest of the `Detection` shape. It then ignores that list as its source of truth and reruns `analyzeText` on `input` using the supplied policy and options. An empty, incomplete, or fabricated caller list does not change the analysis that is applied. Overlaps among effective detections emitted by the engine and pseudonym-map references fail closed. The output is analyzed again; critical residual detections block the result.

Every `SanitizationResult` includes the literal `transmittable: false`, even when `status` is `sanitized`. A sanitized candidate is a local processing result, not permission or evidence sufficient to send it to a server.

The pseudonym map is in-memory only and is never serialized by this package. The application must call `destroy()` at conversation end. It cannot recreate a destroyed map and must not attempt external identity recovery.

## `evaluateRisk(detections, context?)` / `createPolicy(config?)`

Risk reports severity, category-based reasons, and an action. Default actions are `sanitize` or `block`; `warn` is not assigned by default and appears only when a configurable policy requests it for a category that permits that action. `createPolicy` forces `uruguay_id` to `sanitize`, and `health` and `student_record` to non-overridable `block` rules. `indirect_identifier` is always blocked by `actionFor`, even if the caller's policy requests another action. Minimum sanitization actions also remain in effect for other personal identifiers. `fictionalConfirmationMayReduceRisk` defaults to `true`. When the caller sets `context.userConfirmedFictional: true`—a context assertion the package does not verify—it can reduce only a `medium`-level `warn` assessment to `allow`, and only when no non-overridable or critical category is present. It does not remove detections or turn `block` or `sanitize` into `allow`. The [context sprint results](../training/context-sprint/RESULTS.md) describe the observed difference between labelled actions and the default policy.
# Experimental image candidate API

`createLocalImageCandidate(input, options)` runs bounded local Spanish OCR and local face-box detection, merges the detected regions, and may return a freshly encoded PNG candidate. Its result is always `blocked: true` and `transmittable: false`. It is not an approval token and cannot be passed to `analyzeImage` as a protected artifact. `analyzeImage` continues to block image input. YuNet's training-data rights remain unresolved and weights are not included in this package. The current eight-panel human references label full heads, not visible-face boxes, so they support only a synthetic head-coverage experiment; they cannot establish face-detection precision or recall.
