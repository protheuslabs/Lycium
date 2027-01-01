---
tool: regex-tester
name: "Regex Tester and Explainer"
classification: utility
subject: "Study & Teaching"
route: /utilities/regex-tester
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Regex Tester and Explainer

## Purpose and users

Helps CS/data students and writers test regular expressions locally with live highlights, capture-group inspection, student presets, and token-by-token plain-English explanations.

## External references

- [MDN Web Docs: Regular Expressions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions) — JavaScript `RegExp` syntax, flags, capture groups, and zero-length match advancement behavior.

- [regex101](https://docs.regex101.com/editor/groups/) — **competitive; reviewed 2026-12-27.** Capture groups and explanation panel; relate token explanations to exact highlighted match groups.
- [RegExr](https://regexr.com/3dobl) — **competitive; reviewed 2026-12-27.** Reference examples and test suites; add reusable positive and negative cases with local execution.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Implemented `evaluateRegex`, `explainRegexPattern`, and `REGEX_PRESETS` in `apps/lycium-web/src/components/Utilities/regexUtilityModel.ts` with zero-length match loop protection.
- Added interactive utility UI in `apps/lycium-web/src/components/Utilities/RegexTesterUtility.tsx`.
- Scoped refinement: displays numbered and named captures separately, exposes a copy-matches action, and improves narrow-panel table behavior. `regexUtilityModel.test.ts` covers named group retention.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/regexUtilityModel.test.ts`

## Next review

Verify responsive desktop/mobile rendering and live browser interaction.

## 2026-12-16 scoped refinement

- Run regular expression evaluation in a cancellable worker with input bounds and a timeout.
- Show evaluation status and actionable timeout feedback.
- TypeScript and targeted ESLint checked. Browser worker execution remains unverified.

## 2027-01-01 correctness pass

Existing MDN RegExp and regex101 capture-group references inform two independent reliability defects. Global Unicode zero-width matches used one UTF-16 unit advancement and could repeat the prior index in a surrogate pair; advance one complete code point under u now. Optional nonparticipating capture groups previously appeared identical to captured empty strings and named fields vanished from copied JSON; render an explicit unmatched label and retain null in both numbered and named export values. The worker and input bounds remain. Native browser RegExp only, no dependency or source adoption. Dimensions: functionality, reliability, accessibility. Model tests passed; jan1-dev.spec.ts adds concrete UI regression checks, browser/deployment pending. Next: verify replacement and flag workflows independently. No maturity score change.
