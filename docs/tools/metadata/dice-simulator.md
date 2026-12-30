---
tool: dice-simulator
name: "Dice & Probability Simulator"
classification: utility
subject: "General"
route: /utilities/dice-simulator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Dice & Probability Simulator

## External references

- [AnyDice dice documentation](https://anydice.com/docs/dice/) (workflow benchmark): NdS identifies count and faces and individual results form a sum; retain the NdS label for the actual sample.
- [RANDOM.ORG Dice Roller](https://www.random.org/dice/) (competitive benchmark): offers a discrete dice-count selection before rolling; prevent silently substituting a different count.

Sources checked 2026-12-11 through first-party documentation or public pages. Competitor accessibility, mobile experience, privacy, and relative performance were not independently evaluated.

## Improvement history

- 2026-12-11: Blank, fractional and excessive counts could produce a roll that differed from the button label. Roll only for whole counts 1–20, and keep the result tied to the count and sides actually rolled. No external randomness service added.

## 2026-12-15 scoped refinement

Added visual individual dice, total/mean display, and up to 10 transient rolls with face counts filtered to the currently selected die. The history is session-only and is cleared by the user; it is not persisted. `diceSimulatorModel.test.ts` covers deterministic samples, input bounds, and frequency summaries. Browser verification remains pending.

2026-12-15 — Added an integer modifier and optional target score; each roll stores those settings with its result so later input edits do not rewrite the previous outcome. The result hierarchy now foregrounds the adjusted total and labels target success. Targeted ESLint and whitespace checks pass; typecheck and rendered review remain pending because the local dev server stalled during compile and the browser transport closed.

## Next review

Assess whether a distribution or session history helps classroom probability comparisons. No competitive parity or numerical quality rating assigned by this pass. Verify remaining visual, performance and interoperability requirements before deciding maturity.

### Quality dimensions and limits

Functionality, accessibility, and usability. Rolls are generated in the current browser and not saved or sent by this tool. Distribution history and accessibility beyond the tested controls remain unverified. No competitive parity assigned.

## 2026-12-16 compact utility refinement

Adds the exact probability of reaching the target for the selected dice and modifier, calculated from the discrete distribution.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.


## 2026-12-22 correctness pass (pending release)

Existing AnyDice and RANDOM.ORG references remain relevant: discrete outcomes and explicit roll settings. Floating sliding sums lost rare-tail probability and the fixed two-decimal display conflated very rare outcomes with impossible ones. Use integer outcome counts and label nonzero rounded tails as <0.01% (or >99.99% short of certainty). No dependency, external service, or source reuse; existing local distribution logic corrected. Exact-main local model returned 5.37e-19 instead of 1e-40 for a 20d100 maximum target; candidate returns 1e-40. Unit tests cover 20d100 at the maximum, impossible and guaranteed targets. Standalone desktop/mobile and dark Quick Tools passed; production deployment pending; no maturity change.

Dec22 candidate verification: production-mode build/typecheck, 28 focused model tests (three suites), eight dedicated standalone desktop/mobile checks and two dark Quick Tools workflow checks passed. The new distribution test initially used a mismatched label locator; switched to the observed accessible combobox role without changing the output assertion. No production verification or rating promotion.

## 2026-12-30 input correctness
Based on the existing AnyDice/RANDOM.ORG explicit roll-setting workflow, an erased modifier is no longer silently coerced to zero; rolling and target probability are disabled until a whole modifier is explicitly entered. Zero remains valid. Browser regression fixture covers clearing and re-entering zero. Existing model retained; no external code adopted.
