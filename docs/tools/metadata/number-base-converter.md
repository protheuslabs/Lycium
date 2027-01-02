---
tool: number-base-converter
name: "Number Base Converter"
classification: utility
subject: "Mathematics"
route: /utilities/number-base-converter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-10
---

# Number Base Converter

## Purpose and users

Convert exact whole numbers between binary, octal, decimal, and hexadecimal. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net Hex Calculator](https://www.calculator.net/hex-calculator.html) — **Competitive benchmark, reviewed 2026-12-10.** Pairs a direct decimal/hex conversion form with digit and bit-group examples. Lycium should keep its simultaneous equivalents while making input notation explicit.
- [Python integer literals](https://docs.python.org/3/reference/lexical_analysis.html#integer-literals) — **Workflow and technical reference, reviewed 2026-12-10.** Documents familiar binary, octal and hexadecimal prefixes for exact integers. Make literal paste work with the selected base without silently overriding it; Python's full literal grammar and its code are not reused.

- [RapidTables base converter](https://www.rapidtables.com/convert/number/hex-dec-bin-converter.html) — **competitive; reviewed 2026-12-27.** Binary/decimal/hex/octal and fixed widths; clarify arbitrary precision versus signed-width behavior and display leading zeros consistently.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- The shared exact-integer parser accepts signs and offers simultaneous equivalents. Before this pass, prefixed binary and octal literals were rejected while prefixed hexadecimal already worked.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/conversion-compatibility.spec.ts` and `EngineeringAdvancedUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added simultaneous binary, octal, decimal, and hexadecimal results in a shared result grid; Chromium verification shows 255 rendered as `11111111`, `377`, `255`, and `FF` together.


- **2026-12-10 — Paste standard binary and octal literals.** Accept optional `0b` and `0o` for the selected bases, including signed and uppercase forms. Preserve digit validation, the exact results and hexadecimal values such as `0B10`. Verification: 22 focused model tests across this batch; browser tests cover the standalone and Quick Tools flows. Underscores and fractions remain unsupported; next check whether copying individual equivalents would help repeat workflows.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display binary, octal, decimal and hexadecimal results simultaneously instead of requiring one destination at a time.

## 2027-01-02 reversible exact conversion

Existing RapidTables/Calculator.net conversion references support rapid checking in both directions. The source and target selects previously required manual copying and re-entry to verify a round trip. Reverse conversion now transfers the exact output to the input and swaps bases, retains signed arbitrary precision, and disables the action for invalid input or an output beyond the input guard. Reuses existing exact BigInt conversion; no upstream code or dependencies adopted. Dedicated browser case uses a negative integer beyond Number safe precision and checks invalid input. Final deployment verification pending release. Next: evaluate explicit grouping and fixed-width displays separately.
