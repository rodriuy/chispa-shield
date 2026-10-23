# Project license decision

The team selected Apache-2.0 for personal and commercial use, modification, and redistribution under that license's terms. It is still a proposed choice, not an authorized or effective license. `package.json` intentionally remains `private: true` with `license: UNLICENSED`. `LICENSE-APACHE-2.0.proposed` contains the official, unmodified license text for review; `NOTICE.proposed` records the proposed project credit and non-operative status. Neither file grants distribution rights. Ta! Soluciones Digitales is the team's commercial name ([tahecho.uy](https://tahecho.uy)), not treated as a legal owner merely on that basis; the information provided does not record an assignment to that commercial name. Before public release, identify the holder(s) of rights to the included contributions and obtain the necessary Apache grant from the authorized holder(s). See [`ATTRIBUTION_REVIEW.md`](ATTRIBUTION_REVIEW.md) for the current record.

## Options for the rights holder

| Option | Main effect | Compatibility notes |
|---|---|---|
| MIT | Short permissive license; downstream users may use, modify, redistribute, and sublicense while retaining the notice and disclaimer. | Compatible in general with the MIT, Apache-2.0, BSD, ISC, OFL and MPL-2.0 development/runtime components listed in `LICENSES.md`; retain third-party notices. |
| Apache-2.0 | Permissive license with an explicit patent grant, contributor patent termination, and NOTICE conventions. | Compatible in general with the listed permissive dependencies; retain notices and include applicable attribution. Does not settle rights to Chispa marks or third-party model/data assets. |

This is a technical inventory, not legal advice. Neither choice grants rights to Chispa trademarks, third-party model weights, or data. A verified rights-holder attribution and authorization are required before creating a canonical `LICENSE` file or changing package metadata.

## Evidence and recommendation for owner review

The project credit provided by the team is “Chispa — Rodrigo Rodríguez, Belén Viana y Felicia Millán.” It records the team's chosen acknowledgment but does not establish copyright ownership. The repository history records one commit author identity for the Shield changes; commit metadata alone does not establish copyright ownership, employment-related ownership, assignment, or authority to license. No ownership declaration, contribution agreement, or assignment record was found in the reviewed package documentation. Ta! Soluciones Digitales is not presumed to be the rights holder; review any specific contribution or agreement that identifies an employer, contractor, contributor, or other rights holder before preparing an effective copyright notice.

Given the stated preference and the current dependency inventory, Apache-2.0 is the recommended option **if and only if** an authorized holder confirms the grant for every included contribution. Use the exact authorized copyright notice in the eventual `LICENSE`/`NOTICE` as appropriate; preserve third-party notices. If the rights holder cannot be established for every included contribution, keep the repository private and resolve ownership before licensing.

Treat “Chispa” and “Chispa Shield” names and artwork as separate marks/assets. A software license does not grant trademark permission. The team selected a new AI-assisted and vector-reconstructed Chispa Shield identity; its permission and use are documented separately in `TRADEMARKS.md` and `branding/ASSETS.md`. Authority to make the proposed mark permissions still needs confirmation.

The current package has no redistributed YuNet weights, no private Chispa audit documents, and no non-synthetic user records. The Phase 6 image fixture tree and reserved text `test`/`challenge` splits are excluded from the review export.
