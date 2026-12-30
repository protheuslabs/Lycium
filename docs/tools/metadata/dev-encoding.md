---
tool: dev-encoding
name: "UUID, Base64 & Timestamp Suite"
classification: utility
subject: "General"
route: /utilities/dev-encoding
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-30
---

# Developer Encoding

## 2026-12-16 scoped refinement

- Added UTF-8 Base64 and URL decoding, explicit timestamp units and invalid-date handling.
- Grouped modes and input/output controls into a compact workspace.
- TypeScript and targeted ESLint checked. Browser interaction remains unverified.


## External references

- [UUIDTools](https://www.uuidtools.com/generate) (competitive; first-party page reviewed 2026-12-27, not executed). Explicit UUID versions and generation tools; compare version labeling and separate validation versus generation workflows.

- [RFC 4648 section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (technical standard) and [CyberChef Base64 recipe](https://gchq.github.io/CyberChef/?op=From+Base64) (competitive workflow) distinguishes alphabets; [Epoch Converter](https://www.epochconverter.com/) (competitive reference for timestamp conversions).


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Standard Base64 output cannot safely be pasted into URL/path contexts. Add explicit unpadded base64url mode for UTF-8 encode/decode (standard mode unchanged).
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

CyberChef reviewed [f35acd5](https://github.com/gchq/CyberChef/tree/f35acd51000e21f23c1381c4063173f241045a01), [Apache-2.0 license](https://github.com/gchq/CyberChef/blob/f35acd51000e21f23c1381c4063173f241045a01/LICENSE), [ToBase64 operation](https://github.com/gchq/CyberChef/blob/f35acd51000e21f23c1381c4063173f241045a01/src/core/operations/ToBase64.mjs). Reference only; native atob/btoa and TextEncoder/Decoder already cover bounded UTF-8 workflow. Full app/dependency licenses not evaluated for adoption; no copied code.

## 2026-12-29 workflow pass

- Existing Epoch Converter benchmark documents date-to-epoch and epoch-to-date conversion; implement the missing reverse direction using strict UTC ISO timestamps, including negative epochs and millisecond precision. Reject invalid calendar rollover rather than silently correcting it.
- Existing CyberChef and RFC 4648 references motivate immediate reversible encoding: use the current output as the next input and toggle encode/decode, avoiding clipboard and manual re-entry. No new source copied or dependency; browser-local native primitives retained.
- Source edits were made in a locally hosted Runium workspace through its actual MCP revision-scoped proposal, apply, read and export; exported bytes were reconciled against the exact source checkout. Targeted desktop/mobile scenarios in `e2e/dec29-encoding.spec.ts`; browser and release verification pending.
- Functionality and workflow efficiency addressed; no independent quality score or maturity promotion. Remaining: broader timezone-offset formats and larger input behavior.

## 2026-12-30 scoped timestamp pass

- [RFC 3339 §5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6) (technical standard reviewed 2026-12-30) specifies explicit UTC or signed offsets; Epoch Converter remains a workflow reference. Implement offsets without accepting invalid local calendar dates or silently using the browser's timezone. This is a millisecond-precision subset, not full leap-second support.
- Unix timestamp conversion previously silently accepted nondecimal JavaScript numeric syntax such as hexadecimal and binary. Accept decimal/scientific notation explicitly and preserve negative and fractional epochs.
- Retain existing native Date and browser-local primitives; CyberChef upstream reference remains reference-only, no source copied or dependency added. Extract focused deterministic model rather than importing a date library.
- Actual locally paired Runium MCP pinned source ZIP: read, revision-bound proposal, baseline test red on both defects, corrected 4/4 browser-model tests, recovery checkpoint and exact-byte exported source. Full monorepo install/build, Git and release remain external; no unsupported runtime activated.
- New desktop/mobile regression: `e2e/dec30-encoding.spec.ts`; integration and production verification pending. No rating or maturity promotion.
