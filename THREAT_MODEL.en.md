<p><a href="THREAT_MODEL.md">Español</a> · <span>English</span></p>

# Threat model draft

## Intended protection

This package can identify a limited set of sensitive text patterns and apply configured actions before an integrating application sends that text. Its outputs are guidance for a local gate, not a security boundary by themselves.

## Assumptions

- The caller provides the original text directly and uses offsets from this package without altering it.
- The integrating application honors `blocked` and `failed`, avoids logging content, and sends only an explicitly accepted sanitized result.
- A server independently validates content; a client is not trusted and cannot establish safety with an `alreadyScanned` claim.
- Extensions, injected scripts, other page code, and a user-controlled runtime may observe or alter local content.

## Out of scope / unresolved threats

- Modified clients, browser extensions, malicious scripts, compromised devices, memory inspection, screenshots, clipboard managers, or OS-level telemetry.
- Deliberate obfuscation, adversarial Unicode, unsupported languages and formats, image/PDF content, or content exceeding caller limits.
- Re-identification from context after direct identifiers have been removed.
- False negatives, ambiguity in names, and sensitive facts inferred from combinations of innocuous details.
- Data the product must transmit for its operation, account/session data, and any independent server logs or provider retention outside this package.
- Data already stored or sent before an integrating application adopts a verified gate.

Passing these package tests does not show that every personal datum was detected or that no information can leave a product.
