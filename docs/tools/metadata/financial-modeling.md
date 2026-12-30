---
tool: financial-modeling
name: "Financial Modeling Studio"
classification: utility
subject: "Business & Finance"
route: /utilities/financial-modeling
priority: expanded
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-27
reference_minimum: 5
---

# Financial Modeling Studio

## User journey

Define a monthly forecast horizon and starting cash; add product/service revenue streams, direct variable costs, operating expense and personnel lines, capital purchases, and financing events; compare editable base/optimistic/conservative scenarios; inspect the monthly cash projection; save, reopen, import, and export the model.

The projections are planning illustrations. The tool is not accounting software, a three-statement model, a valuation engine, or financial advice.

## Implementation and reuse review — 2026-12-14

The former four-input 12-month calculator has been replaced with a versioned model document and deterministic monthly forecast. Projected values run through Spreadsheet Studio's existing non-executable formula evaluator (`spreadsheetStudioModel.ts`), so dependency calculation and explicit formula errors share the existing implementation. `UtilityLineChart` renders scenario ending-cash projections. Browser-local projects use a separate IndexedDB store; JSON import validates a bounded schema and exports remain portable.

No new runtime dependency or service was introduced. The project supports 1–36 months, up to 10 lines per assumption category, and USD, CAD, EUR, GBP, or AUD display. Scenario factors apply to a common base assumption set; individual line-level scenario overrides, tax, receivables, debt amortization, and a balance sheet are not modeled.

## Product reference review

- **Causal / Lucanet xP&A** ([current financial forecasting and scenario planning](https://www.lucanet.com/en/solutions/financial-forecasting-and-scenario-planning/), [Causal joining Lucanet](https://causal-2-0.webflow.io/blog/causal-joins-the-lucanet-group)): scenario analysis and driver-based planning are relevant. Causal is no longer an independent product; its acquired technology is now in Lucanet. Lycium does not claim parity with enterprise planning.
- **Microsoft Excel Scenario Manager** ([official workflow](https://support.microsoft.com/en-us/excel/switch-between-various-sets-of-values-by-using-scenarios)): named assumption sets and scenario summaries inform the comparison cards. Excel remains substantially broader; no spreadsheet import or workbook formula editing is claimed here.
- **TheFinmark** ([financial modeling and forecasting](https://www.thefinmark.com/financial-modelling-forecasting/)): visible assumptions, cash-flow projections, and scenario discussion provide a transparency benchmark. The reviewed page describes a professional service, not a reusable software dependency.
- **Pry via Xero marketplace** ([listing](https://apps.xero.com/us/app/pry)): historical startup forecast, budget, and runway workflow reference; availability and current product status must be rechecked before treating it as an active competitor or integration candidate.

## Capability audit

| Capability | State | Evidence / limitation |
| --- | --- | --- |
| Configurable horizon and starting balance | implemented | `financialModelingModel.ts`; 1–36 months and finite starting balance are validated. |
| Multiple revenue streams, growth, variable costs | implemented | Revenue and direct costs project monthly through the shared spreadsheet formula engine. |
| Operating expenses, personnel, capital events, financing | implemented | Recurring costs and month-specific cash events are separately represented and shown in the projection. |
| Base and comparative scenarios | implemented | Scenario multipliers/deltas for revenue, growth, expenses, and capital spending; deterministic comparisons and chart. |
| Save, reopen, import, export | implemented | Versioned JSON and per-project IndexedDB store; transaction completion gates the Saved state. |
| Monthly scenario projection CSV | implemented | A local export includes each scenario's monthly revenues, costs, cash flow, and ending balance; untrusted scenario labels are escaped against spreadsheet formula injection. |
| Revenue recognition, receivables/payables, debt schedule, tax, P&L/balance sheet | missing | The current output is cash projection and operating break-even only. |
| Sensitivity tables and formula-driven custom model | partial | Three scenario dimensions can be changed; there is no arbitrary formula authoring, Monte Carlo analysis, or goal seek. |
| Independent financial model review | missing | Deterministic tests cover arithmetic, scenarios, and validation, but no finance-professional review has occurred. |

## Verification

`financialModelingModel.test.ts` verifies multi-stream revenue, expenses, capital expenditure, financing, deterministic scenarios, malformed inputs, CSV escaping, and export shape (4 model tests total). TypeScript and targeted lint pass. The desktop Playwright run exercised the new summary and CSV download, then stalled on the later page reload; mobile Playwright navigation also stalled. Direct Chromium mobile inspection at 412 px confirmed no page-level horizontal overflow and readable assumption editors; the ending-cash dashboard summary was visually inspected. Production build and persisted reload verification were not completed for this pass.

## External references

- [Lucanet Financial Forecasting and Scenario Planning](https://www.lucanet.com/en/solutions/financial-forecasting-and-scenario-planning/) — current Causal/Lucanet product-family benchmark.
- [Microsoft Excel Scenario Manager](https://support.microsoft.com/en-us/excel/switch-between-various-sets-of-values-by-using-scenarios) — official named-scenario workflow.
- [TheFinmark financial modeling service](https://www.thefinmark.com/financial-modelling-forecasting/) — assumptions and scenario-transparency reference.
- [Xero Pry listing](https://apps.xero.com/us/app/pry) — historical founder-planning reference; current availability not established.
- [Spreadsheet Studio formula model](../../../apps/lycium-web/src/components/Utilities/spreadsheetStudioModel.ts) — existing local formula engine reused for projections.

- [Fathom scenario creation](https://support.fathomhq.com/en/articles/4606820-create-scenarios) (competitive/workflow, 2026-12-27): alternative scenarios follow but do not overwrite main forecast; support individually named scenario overrides and clear baseline reset.
- [Jirav scenario planning](https://www.jirav.com/scenario-planning) (competitive, 2026-12-27): models best/worst outcomes and specific decisions; expose driver-level scenario changes and cash impacts within the smaller existing forecast scope, not three-statement parity.
- [LivePlan Financial Forecasts & Scenarios](https://www.liveplan.com/features/financial-forecasts-and-scenarios) (competitive, 2026-12-27): documents versions of a forecast and side-by-side comparison of hiring or equipment decisions; compare cash impacts for named scenarios and show changed assumptions without implying full accounting parity.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

### Additional benchmarks — 2026-12-28

- [Float cash flow forecasting](https://www.floatapp.com/product) — competitive/workflow (SMB finance teams). Toggle individual budget assumptions to see cash impacts; compare scenarios without changing the main forecast and switch planning horizons. Opportunity: visible assumption deltas and cash-threshold warnings; connected accounting/bank data remain explicitly outside scope.
- [PlanGuru budgeting and forecasting](https://planguru.com/features/budgeting-forecasting/) — competitive/workflow (small businesses and finance professionals). Per-line projection choices, period-specific one-off values and collection timing demonstrate where cash forecasting differs from invoiced revenue. [Its cash flow documentation](https://planguru.com/features/cash-flow-forecasting/) also describes loan amortization flowing into cash projections; benchmark consistent principal/interest treatment, not its full financial statements.
- [Formula.js](https://github.com/formulajs/formulajs) — technical implementation reference (spreadsheet-compatible deterministic calculation); compare the boundary behavior of loan and discount formulas with local primitives. No finance-expert validation is implied by an upstream test suite.

## Scoped improvement — 2026-12-15

- **Functionality:** Added a multi-scenario monthly CSV export with safe label escaping, in addition to portable editable-model JSON.
- **UI:** Added a compact base-scenario decision summary for ending cash, operating break-even, and minimum cash, keeping key forecast outcomes visible above the detailed assumptions and projection table.
- **Verification:** Deterministic CSV tests pass, TypeScript and targeted lint pass, and Playwright reached the summary/export assertions. The local dev server stalled during reload, so reload persistence is not claimed. A direct 412 px mobile browser render was inspected.


## 2026-12-17 portfolio consolidation

Added fixed-rate loan amortization and funding/debt service in cash projections.

## 2026-12-27 reference-driven workflow pass

- Existing Excel Scenario Manager and Lucanet references already cover changing assumptions and forecasting. No new dependency or borrowed source: reuse existing scenario capitalMultiplier and projection engine.
- Expose previously hidden capital spending multiplier for each scenario, so users can forecast a capital-intensive case without editing underlying baseline values.
- Display net cash flow next to operating cash and ending cash; first scenario summary identifies its actual name and calculation reuse avoids recalculating the same model. Not accounting, independent finance review or mature parity claims.

Verification: targeted deterministic tests in dec27-business.test.ts and existing pricing/scenario model tests pass (10 total across three files); exact browser cases in dec27-business.spec.ts awaiting combined run. No score or maturity promotion.

## Reference enrichment — 2026-12-28

These first-party public documentation/product descriptions were reviewed, not products executed or accounts connected. Focus on transparent, monthly, founder/small-business cash planning and education, not an implicit accounting or enterprise FP&A promise.


### Scope-based workflow comparison and next acceptance checks

Source audit at Lycium commit `26d690e1`: `financialModelingModel.ts` projects via SVC-14 (`spreadsheetStudioModel.ts`), invokes `loanAmortization.ts`, and exports versioned local JSON and scenario CSV; SVC-08 supplies the chart. Scenario model has global revenue/expense/capital multipliers, not independent per-line overrides. The quality record remains unevaluated; the open financial-statement-coverage and independent-finance-review findings remain open. The December 17 loan work supersedes the earlier debt-schedule limitation only for fixed-rate loans; no other financial statement capability is inferred.

| Rank | Workflow and benchmark | Lycium source state / acceptance check |
| --- | --- | --- |
| 1 | Compare base, downside and one specific decision (Float, Fathom, Jirav, Excel) | Global scenario factors exist. Override one named cost or revenue line without changing base inputs; compare three ending balances and the changed line, persist/import and reproduce CSV. |
| 2 | Reconcile projection and financing event (PlanGuru) | Fixed-rate amortization and monthly cash projection exist. Verify zero-rate and positive-rate fixtures: payment equals principal plus interest, last outstanding balance is near zero, loan proceeds enter once and debt service leaves cash once; retain exact calculation conventions and visible limitations. |
| 3 | Interpret liquidity and risk (Float, LivePlan) | Summary and cash chart exist. Identify first negative-cash month and minimum cash (including opening balance) for a known fixture; distinguish operating break-even from liquidity and expose assumptions beside scenario results. Validate keyboard/mobile/table CSV. |
| 4 | Account for receipt/payment timing (PlanGuru) | Missing. First prove bounded explicit timing offsets using a simple receivable/payable cash example; no P&L or balance-sheet claim until linked statements reconcile and independent review passes. |

## Open-Source Implementations

- **Formula.js 4.6.1**, [repository at d2eb30701becbe1a2be8546180b56fbe5ca45e0b](https://github.com/formulajs/formulajs/tree/d2eb30701becbe1a2be8546180b56fbe5ca45e0b) (upstream commit 2026-11-17; source/license inspected 2026-12-28). [Actual MIT license](https://github.com/formulajs/formulajs/blob/d2eb30701becbe1a2be8546180b56fbe5ca45e0b/LICENSE) permits commercial use/modification/distribution with copyright and permission notices. `src/financial.js` implements FV, PMT, IPMT, PPMT and NPV; `test/financial.js` exercises formula behavior. Browser-compatible JavaScript package candidate for future shared formula additions; review bessel/jstat and all transitive license/security obligations, bundle impact, and Excel sign/timing conventions before adoption. Reference-only library review, no direct dependency, selective reuse, or fork. Keep existing SVC-14 and local amortization primitive authoritative; compare independently constructed test cases rather than copying code or replacing a working evaluator. No upstream test execution or licensing clearance of dependencies.

## 2026-12-30 reference-guided improvement

- Liquidity comparison target from Float/LivePlan dossier: include opening cash in minimum cash and show a negative opening balance explicitly, distinct from month-one cash shortfall and operating break-even.
- Imported financial documents now require actual finite numeric assumption fields, rejecting null, strings, and omissions before the shared spreadsheet engine could silently substitute zero. Existing projection, persistence format and amortization engine remain unchanged.
- Formula.js pinned reference above remains reference-only; no dependency or source reuse. Model assertions and synthetic import/opening-liquidity browser test in `dec30-studios.spec.ts` added; integrated verification pending. No independent financial validation or maturity promotion.
