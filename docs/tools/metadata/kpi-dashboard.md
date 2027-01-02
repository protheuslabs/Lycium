---
tool: kpi-dashboard
name: "KPI Dashboard Builder"
classification: utility
subject: "Business & Finance"
route: /utilities/kpi-dashboard
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-25
---

# KPI Dashboard Builder

## External references

- [IBM KPI targets](https://www.ibm.com/docs/en/bpm/8.6.0?topic=kpis-kpi-targets-ranges) — Documents target-based KPI measurement. This tool currently supports achievement targets.

- [Klipfolio Klips](https://www.klipfolio.com/) — competitive/visual; Public dashboard examples combine metric cards with period and comparison data; add meaningful previous-period and goal context to local KPIs.
- [Databox](https://databox.com/) — competitive/workflow; Documents metrics, dashboards and trackable goals; display goal direction, progress and accountable metric definitions rather than colors alone.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## 2026-12-16 compact workflow follow-up

Added live target and current-value editing with progress indicators, input validation and hydration-safe local storage.

TypeScript and targeted tests checked. Scenario creation and KPI editing verified in the local browser; other interactions remain pending.

## External references (reviewed 2026-12-25)

- [Geckoboard goal widgets](https://support.geckoboard.com/en/articles/6055737-add-goals-to-number-widgets) (primary workflow): explicitly distinguishes goals that aim to increase versus decrease a metric.
- [Datadog Query Value](https://docs.datadoghq.com/dashboards/widgets/query_value/) (secondary workflow): lets the user choose whether increases or decreases represent improvement.
- [Power BI visual export](https://learn.microsoft.com/power-bi/visuals/power-bi-visualization-export-data) (data portability reference): exports visualized values as tabular CSV. [Datadog widget configuration](https://docs.datadoghq.com/dashboards/widgets/configuration/) also documents per-widget CSV download; Lycium's snapshot instead includes all current local metrics.
- These are documented workflows only; no authenticated dashboards operated.

## Open-source implementations

- Reference only: [Grafana threshold editor tests](https://github.com/grafana/grafana/blob/135da22061b1e665b8e7871186b179b2923ca87d/public/app/features/dimensions/editors/ThresholdsEditor/ThresholdsEditor.test.tsx), current reviewed revision 135da22 (2026-12-25), [AGPL-3.0](https://github.com/grafana/grafana/blob/135da22061b1e665b8e7871186b179b2923ca87d/LICENSE). Tested threshold semantics are useful context, but the product's full data-source/panel architecture is unnecessary for simple local targets. Reused Lycium's existing DataUtilityModel JSON-to-CSV and downloadText functions instead; no upstream code or dependencies. Upstream security and dependency licenses not audited because no source adopted.

## 2026-12-25 scoped acceptance

Direction is editable per KPI, defaults to the existing higher-is-better mode and handles zero for at-most targets. A 15-minute wait against a 10-minute maximum is unmet, while lowering current and maximum to zero is met. Snapshot CSV uses the same goal calculation and neutralizes spreadsheet formula-like text. The KPI model tests and desktop/Pixel 7 scoped component route test passed, including actual downloaded CSV and reload. Full app build, native route/Quick Tools and production checks pending. Next: support historical data only as a distinct, bounded dashboard workflow after reviewing persistence/privacy.


## 2026-12-28 scoped workflow refinement

Existing Geckoboard/Databox documented goal workflows support editable metric definitions; source review found names/units immutable after creation and tiny nonzero gaps rendered as zero. Added explicit name/unit edit/save/cancel retaining values and goal direction, and scientific display for sub-millithreshold gaps. Existing KPI model and local CSV primitives reused, no dependency or external code. New model and route coverage test small nonzero gaps and persistence. Independent production verification pending.


## 2027-01-02 scoped workflow refinement

Existing Databox, Geckoboard and IBM target references and prior pinned Grafana reference-only threshold tests remain suitable. Updating numeric KPI fields could not clear or hold an intermediate invalid draft because values were immediately coerced back to the previously stored number. Allow a temporary invalid draft with accessible feedback, retain last valid target/current and chart, commit valid numbers without changing the existing goal direction, and restore valid display on blur. Reused local model, no dependency/source adoption. Next: assess metric history/period comparison.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
