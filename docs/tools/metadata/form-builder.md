---
tool: form-builder
name: "Form Builder"
classification: utility
subject: "General"
route: /utilities/form-builder
priority: standard
review_status: reviewed
last_substantive_review: 2027-01-02
---

# Form Builder

## Purpose and users

Compose a simple form from common input types and export its field configuration as JSON.

## 2026-12-15 scoped refinement

New fields can be marked required, and the preview reflects native browser required validation for the supported input types. The title bar, field composer, and preview now use responsive theme-token layouts.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Added in-place field label/type/required editing, ordering, and deletion. The live preview uses native form validation and explicitly states that responses are not submitted.
- Split the field editor and live preview into responsive, theme-aware panels; made JSON copy and file download distinct actions.
- TypeScript and targeted ESLint passed. The rendered editor was inspected in the local browser; no automated tests were run for this checkpoint.


## External references

- [Reference implementation or product documentation](https://github.com/json-schema-org/json-schema-spec)

- [Google Forms authoring](https://support.google.com/a/users/answer/9303071?hl=en) (competitive/workflow, 2026-12-27): documents typed questions, descriptions, sections and preview; keep a clear editor-to-preview flow with field-level validation.
- [Microsoft Forms](https://support.microsoft.com/en-us/forms/create-a-form) (competitive, 2026-12-27): documents choice, text, rating, date and section questions; support clear type selection, required inputs and structured schema export.
- [Jotform drag-and-drop builder](https://www.jotform.com/features/drag-and-drop/) (competitive/interaction, 2026-12-27): documents adding and repositioning fields and conditional logic; offer keyboard-accessible ordering and preview before considering branching.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## 2026-12-17 portfolio consolidation

Added conditional visibility, validation, local submissions and CSV export.


## 2026-12-28 focused workflow repairs

Existing Google Forms and Jotform references motivate safe question edits and conditional order. Moves that would break dependencies previously removed conditions silently; now such moves are disabled. Changing type clears incompatible constraints, draft value and error; unchecked checkbox conditions treat default unchecked as false and ignore stale non-checkbox bounds. Existing local response and CSV workflow preserved.

Reused adequate dated references from this record and existing local model/UI primitives; bounded repairs only, no external source or dependency adoption. No maturity/score change. Targeted regression cases in `dec28-studios.spec.ts` and model checks in `dec28-studios.test.ts`; production verification pending the combined release.

## 2027-01-01 focused workflow improvements

Two response integrity gaps: untouched unchecked checkboxes were blank rather than false in CSV; impossible minimum/maximum combinations silently made forms unsatisfiable. Visible unchecked checkboxes now serialize an explicit false; hidden fields remain omitted. Invalid finite/range/integer length constraints are reported on the field and prevent response submission or form export until corrected. Existing Google Forms and Microsoft Forms typed question/validation references informed these bounded workflow corrections. No new dependency or source adoption. Model and grouped actual-route cases cover captured CSV and range guards. Integrated browser/live verification pending; no maturity or score promotion.

## 2027-01-02 initialization and recovery

The January 1 production browser pass exposed a race: editable starter controls appeared before stored form initialization, so early edits could be replaced by restored fields. Hold editing, preview and export until the browser storage load completes, with a status announcement during initialization. Existing Google Forms and Microsoft Forms references motivate restoring a saved draft before editing. Reuse existing React loading state and storage effect; no new code dependency or external source reuse. Delayed-script browser regression verifies no premature editor or export, restoration and durable title edits; combined release verification pending. No maturity promotion.
Public Runium scoped GitHub import resolved exact main `e997d313d5c2aca1efbe42d38cb8db7b13f1d9ca` and two source dependencies; the paired official companion 0.8.0 applied the precise replacement, checkpointed and exported the one changed file with verified byte and ZIP hashes. Integrated native build/browser/Git delivery still required because Runium reports package-scoped native tasks unavailable. No runtime permission expansion.
