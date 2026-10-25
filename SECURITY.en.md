<p><a href="SECURITY.md">Español</a> · <span>English</span></p>

# Security policy

## Project status

Chispa Shield is an experimental package. `validated: false` remains in effect, and no API result authorizes transmission or storage of original or processed content. Do not use it as the sole protection for personal or sensitive data.

No private security-reporting email is designated. Do not put personal data, credentials, or confidential exploit details in public issues.

## Private reporting

Once GitHub Private Vulnerability Reporting is enabled, use **Security → Advisories → Report a vulnerability**. Do not post details of an undisclosed vulnerability in a public issue. The repository remains private until the team authorizes publication.

The confirmed primary security contact is Rodrigo Rodríguez (`rodriuy`). The team has not designated a backup. There is no alternate reporting email or committed response time.

The primary contact will triage reports privately, try to reproduce them with synthetic data, and coordinate a fix and disclosure with the reporter. The team does not request real student records, production credentials, or private Chispa content. If GitHub Private Vulnerability Reporting is unavailable for the public repository, the team must agree on and document another monitored private channel before announcing the project.

Official instructions: [configure private vulnerability reporting on GitHub](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository).

## Scope

Security reports relevant to this code include reproducible cases where the package:

- leaks input values through errors, logs, results, or network requests;
- fails to block unsupported, failed, or uncertain processing;
- produces an output that retains source content contrary to the documented format-specific behavior;
- permits a critical detection to be overridden by contextual analysis or user policy;
- imports application-private code or an unreviewed external runtime resource.

Reports must use synthetic data. Do not test against production Chispa, real accounts, real students, or third-party services.

## Known security limits

The text/context baseline has measured false negatives, including names, health details, family relations, and indirect identifiers. The Phase 8 policy diagnostic allowed cases labeled for sanitization or blocking. Image protection is not validated and images remain blocked. PDF is experimental and blocks many structures, including scans and low-confidence or mismatched OCR. TXT/CSV/PDF candidate generation does not prove complete detection. A modified client can bypass local checks; an integrating backend must independently verify content before storage or provider calls.

See [THREAT_MODEL.en.md](THREAT_MODEL.en.md), [LIMITATIONS.en.md](LIMITATIONS.en.md), and [Phase 8 report (Spanish)](benchmarks/PHASE8_REPORT.md).
