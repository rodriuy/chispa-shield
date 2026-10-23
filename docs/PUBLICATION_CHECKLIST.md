# Publication checklist — not yet approved

This checklist prepares a future review. It does not authorize publishing, package release, deployment, or announcement. Current package metadata is `private: true` / `UNLICENSED`; `validated: false` remains; no processed content is approved for transmission.

## Must resolve before any public repository

- [ ] Confirm who owns or controls rights to the complete tree and obtain the required Apache-2.0 authorization. Ta! Soluciones Digitales is the team's commercial name ([tahecho.uy](https://tahecho.uy)), not by itself evidence of a legal copyright holder; no assignment to that commercial name is recorded in the information provided. Review any specific agreement, contribution, or other evidence that identifies another rights holder. The project credit “Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán” is an acknowledgment, not a copyright notice. Apache text exists only as `LICENSE-APACHE-2.0.proposed`; it is not effective.
- [ ] Obtain mark-holder approval for the proposed Chispa and Chispa Shield usage and the AI-assisted vector identity. See `TRADEMARKS.md` and `branding/ASSETS.md`.
- [x] Designate Rodrigo Rodríguez as primary security maintainer; the public profile `rodriuy` matches his display name and repository commit identity. Confirm access before granting it.
- [ ] Designate a backup GitHub security maintainer and confirm that account.
- [ ] After the repository is public, enable and verify Private Vulnerability Reporting and notifications as described in `SECURITY.md`.
- [ ] Decide which phase artifacts, training material, image fixtures, browser outputs, and Lab assets may be redistributed after license/provenance review.
- [x] Generate a new private review snapshot with a clean one-commit review history; inspect the allowlisted 118-file tree, file hashes, paths/content, URLs, PNG chunks/CRC, and exclusions. Do not push its synthetic `.git` history.
- [x] Run Gitleaks 8.30.1 on the exact snapshot. Its official release archive SHA-256 was verified; it found no secrets. The temporary scanner is not a project dependency.
- [x] Install the exact full snapshot from its lockfile with offline npm in `/dev/shm`. `npm ci --offline --no-audit --no-fund` installed 62 packages; `npm run check` passed import checks, build, core tests, and 32 Node subtests. No GitHub Actions execution is claimed.
- [x] Check the lockfile license inventory: 96 entries, zero missing license metadata, exact lock match. Earlier `npm audit --audit-level=high` found 0 advisories; dependency files have not changed in this review.
- [x] Install/build/test the package tarball in an empty temporary consumer with offline npm; import the public API and execute the example. It contained 76 files (1,501,660 archive bytes; 1,774,503 unpacked bytes), remained `private: true` / `UNLICENSED`, and did not contain the proposed license drafts.
- [x] Run Lab browser tests from the exact snapshot in Chromium with local resources: 0 external HTTP requests, 0 external WebSocket attempts, 0 page errors, and 53 local requests. This is not a physical-device test.
- [x] Refresh authentic Lab screenshots with synthetic content and the supplied Chispa Shield vector identity. The PDF candidate is an experimental output; image and medical PDF examples show real blocks.
- [x] Reconcile README claims with current API behavior, limitations, and the Phase 8 report.
- [x] CI passed on a clean checkout of the private GitHub repository `rodriuy/chispa-shield` at commit `e0e672e` (Actions run `39889075359`). The workflow completed locked install, npm audit, dependency license inventory, TypeScript/import/unit tests, Node diagnostics, clean consumer install, Chromium install, qpdf install, Lab build and Lab browser test. The first run exposed a missing CI system tool (`qpdf`); the workflow was corrected and the full run passed. No package publishing workflow is configured. The run included GitHub warnings about the legacy Node 20 runtime metadata on `actions/checkout@v4` and `actions/setup-node@v4`, and the upcoming `ubuntu-latest` image migration; these did not fail the run and should be revisited during routine workflow maintenance.
- [ ] Review `LICENSES.md` and third-party notices, including fonts, OCR assets, model artifacts, and screenshots. The selected Chispa Shield SVGs are documented as AI-assisted and vector-reconstructed; permission and rights status are not represented as exclusive or covered by Apache-2.0.
- [ ] Obtain explicit release approval before making the repository public, publishing a package, or announcing anything. Current authorization is limited to creating/uploading a private repository after rights and destination are resolved.

## Claims that must remain explicit

- The contextual detector is not validated and has substantial synthetic diagnostic misses.
- In the Phase 8 engineering-authored 35-case fixture, policy allowed 4/8 cases labeled for blocking and 3/14 labeled for sanitization. The labels were not independently reviewed by humans.
- Images are blocked for transmission; visual detectors are experimental and not validated.
- PDF processing is experimental and limited to a narrow subset; unsupported visual content and uncertain OCR block.
- Browser tests do not cover physical iPhone/Android devices, all Chispa backend routes, or all Firestore/Storage transports.
- Synthetic results are not guarantees for real educational data, and no claim of complete anonymization, legal compliance, or absence of leakage is supported.

## Prepared materials

- Spanish-first `README.md` and equivalent `README.en.md`.
- API, architecture, threat-model, limitations, and Phase 8 benchmark documentation.
- This checklist, `CONTRIBUTING.md`, and `SECURITY.md` draft.

The initial private review candidate and its 118-file inventory are recorded in `REVIEW_ONLY.json`; the uploaded tree differs only by the documented qpdf CI prerequisite. GitHub Actions was run successfully on the private repository after that correction. Private hosting does not establish copyright ownership or public license authority. Apache authorization, mark-holder approval, backup security maintainer, future GitHub Private Vulnerability Reporting setup, final third-party notice review, and final human release approval remain unresolved. The package remains `private: true` / `UNLICENSED`, `validated: false`, and `transmittable: false`.
