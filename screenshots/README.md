# Chispa Shield Lab captures

These PNG files were captured from the local Lab using Playwright and synthetic examples. They are screenshots of the running interface, not mockups. They use the selected Chispa Shield vector identity documented in `branding/ASSETS.md`; no copied Chispa logo is included. The Chispa and Chispa Shield mark permissions remain subject to confirmation by the relevant rights holder.

## Capture set

| File | What it shows |
|---|---|
| `home.png` | Lab landing state and local/experimental/transmission indicators. |
| `text-before-after.png` | Actual text analysis and local sanitization of a synthetic Uruguayan identity number. |
| `csv-before-after.png` | Actual candidate sanitization of a synthetic names CSV. |
| `csv-blocked.png` | Actual policy block for a synthetic grade record. |
| `pdf-result.png` | Actual local experimental reconstruction of a synthetic school PDF; the QDF witness check passed in the same browser test. |
| `pdf-blocked.png` | Actual policy block for a synthetic medical PDF. |
| `photo-blocked.png` | Actual image API block; the illustration is explicitly synthetic and is not a detector result. |
| `desktop-1280x720.png` | Full-page capture after setting the Chromium viewport to 1280×720; the PNG is 1280×737 because the full page is taller than the viewport. |

Recaptured on 2026-10-22 in Chromium at 1600×900 and 1280×720 viewport sizes on the local development host; most captures use full-page mode, so their pixel dimensions can exceed the viewport. The run observed 0 external HTTP requests, 0 external WebSocket attempts, and 0 page errors. It exercised local text, TXT, CSV, the school-PDF candidate, damaged and medical PDF blocks, and image blocking. It did not exercise Chispa backend traffic, a physical mobile device, or real educational files.

The PDF capture proves only that this one synthetic input generated a readable-looking candidate with its synthetic identifier absent from the inspected QDF output. It does not establish detector coverage or safe handling of arbitrary PDFs. The text and CSV captures likewise show selected examples and do not imply that all sensitive values are detected.

Do not reuse the images as evidence of general accuracy, compliance, complete anonymization, or authorization to transmit. Rights to redistribute the project logo and screenshots must be confirmed before public release.
