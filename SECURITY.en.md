<p><a href="SECURITY.md">Español</a> · <span>English</span></p>

# Security policy

Chispa Shield is an experimental project. **It has not been validated to protect real personal data** and should not be used as the sole privacy safeguard. Current limitations are described in [LIMITATIONS.en.md](LIMITATIONS.en.md).

## Reporting a vulnerability

If you find a potential security issue, use **Security → Advisories → Report a vulnerability** to submit a private report. Please do not disclose details of unpatched vulnerabilities in public issues or discussions.

To help us investigate, describe what happened, how to reproduce it, and what you expected to happen. Use synthetic data only. Do not include actual student information, passwords, or production-system content.

## Issues we want to investigate

- Sensitive information unexpectedly appearing in results, errors, logs, or network requests.
- Files or operations that should be blocked but are not.
- Data remaining in a processed file when it should have been removed.
- Unexpected network requests or external resource loads made by the package.

## What happens next

We will review reports and, if we confirm an issue, work toward a fix and coordinate disclosure with the reporter. We are a small team and cannot guarantee a response time.

## Known limitations

Text detection still has measured false negatives, PDF processing remains experimental, and photographs are blocked. No API result authorizes transmitting content to third parties (`transmittable: false`; `coverage` categories have `validated: false`).

For more detail, see the [threat model](THREAT_MODEL.en.md), [known limitations](LIMITATIONS.en.md), and [test results (Spanish)](docs/PROGRESO.md).
