<p><a href="SECURITY.md">Español</a> · <span>English</span></p>

# Security policy

## Project status

Chispa Shield is an experimental package. `validated: false` remains in effect, and no API result authorizes transmission or storage of original or processed content. Do not use it as the sole protection for personal or sensitive data.

The package has not been publicly released. No email contact is designated. Do not put personal data, credentials, or confidential exploit details in public issues.

## Private reporting and maintainer assignment

This repository is still private, so GitHub's repository-level Private Vulnerability Reporting is not yet enabled. GitHub documents this feature for public repositories. When the repository is made public, an owner or administrator must:

1. The team designated **Rodrigo Rodríguez** as the primary security maintainer. The public GitHub profile `https://github.com/rodriuy` returns the display name Rodrigo Rodríguez, matching the account name in the repository's commit metadata. Confirm this is the account to grant access to before adding it to the repository. The **backup maintainer is not yet designated**.
2. Give both people repository administrator or security-manager access as appropriate, and confirm that each can view private vulnerability reports. Do not grant broader access than needed.
3. Open the repository **Settings → Security and quality → Advanced Security** and enable **Private vulnerability reporting**.
4. Ensure both maintainers receive the repository's security-alert notifications. GitHub sends these to repository administrators and security managers who watch all activity or subscribe to **Security alerts**, and who have notifications enabled. Have both maintainers set **Watch → Custom → Security alerts** (or All Activity) and enable the relevant account notification channel; test notification delivery after enabling.
5. Confirm that the repository's **Security → Advisories** page exposes **Report a vulnerability**. If the feature cannot be enabled or no two maintainers can reliably receive reports, do not announce the project until the team approves and documents another monitored private channel.

GitHub instructions: [configure private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository). Public issues are not an appropriate channel for undisclosed security problems.

The primary role is assigned by the team, but repository access has not been granted. The backup role and account remain pending. Do not invent an email address or account. Confirm the primary account with the maintainer and designate a backup before public launch.

Maintainers should acknowledge and triage reports privately, reproduce them only with synthetic fixtures or isolated local environments, coordinate a fix and disclosure with the reporter, and publish an advisory when appropriate. Do not request or accept real student records, production credentials, or private Chispa content. No response-time commitment is established. If GitHub Private Vulnerability Reporting cannot be enabled for the eventual repository, do not publish until the project approves and documents another monitored private channel here.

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

## Response

Once a maintainer contact and private channel are confirmed, reports will be triaged, reproduced with synthetic fixtures, fixed with regression coverage where feasible, and documented. No response-time commitment is established yet.
