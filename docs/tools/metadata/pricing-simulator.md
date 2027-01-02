---
tool: pricing-simulator
name: "Pricing Simulator"
classification: utility
subject: "Business & Finance"
route: /utilities/pricing-simulator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Pricing Simulator

## External references

- [Stripe SaaS business guide](https://stripe.com/en-ca/guides/atlas/business-of-saas) — Explains the constant-churn lifetime model; Lycium uses gross profit per customer.

- [Baremetrics LTV](https://help.baremetrics.com/en/articles/5380345-ltv-lifetime-value) — **workflow; reviewed 2026-12-27.** Recurring revenue per customer and churn rate; expose no-churn assumptions and distinguish revenue from gross profit.
- [ChartMogul LTV](https://help.chartmogul.com/article/208-chart-customer-lifetime-value-ltv) — **workflow; reviewed 2026-12-27.** Compares customer lifetime value and acquisition cost; present labeled CAC assumptions rather than conflating monthly price and LTV.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-16 compact utility refinement

Adds responsive projection cards, retained-customer estimates and explicit zero-churn handling. Lifetime gross profit uses unit margin divided by churn.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## 2026-12-27 reference-driven workflow pass

- Workflow reference: [Stripe CAC payback](https://stripe.com/resources/more/what-is-the-cac-payback-period), reviewed 2026-12-27; gross-profit payback and lifetime gross-profit/CAC compare assumptions without guessing a denominator. No external code or services used.
- Added optional acquisition cost inputs, gross-profit payback and LTV/CAC; no positive unit gross profit or zero churn/acquisition denominator explicitly unavailable.
- Browser-local assumptions including empty CAC persist across reload; no external storage. Limitations: constant churn, no cohorts or actual cash acquisition tracking.

Verification: targeted deterministic tests in dec27-business.test.ts and existing pricing/scenario model tests pass (10 total across three files); exact browser cases in dec27-business.spec.ts awaiting combined run. No score or maturity promotion.

## 2026-12-29 bounded workflow correction

Stripe CAC payback existing reference: consistent assumption validation. Do not present acquisition projections when the primary price/customer/churn form is invalid. CAC model preserved; no new forecasts or external data.

Implementation: native existing components and storage/model patterns; retained reference-only research, no upstream code copied, new dependency, or maturity/score change. Evidence: source inspection and dedicated browser regression in `e2e/dec29-business.spec.ts`; full integrated verification pending.


## 2027-01-02 focused workflow pass

Two workflow refinements continuing the existing Stripe/Baremetrics/ChartMogul assumption transparency: a twelve-month explicitly zero-new-customer cohort forecast with month-end churn and cumulative revenue/profit, plus a reset to starting example assumptions. The forecast retains the existing monthly revenue/profit arithmetic and rejects nonfinite totals. Local model checks cover 0%, 10% and 100% churn and overflow; browser cases exercise actual forecast rows and reset/reload. No external libraries or data adopted.

Reference coverage reused from the dated preceding reviews; no upstream source newly adopted or independent competitor parity asserted. Verification: jan2StudioModel.test.ts and/or e2e/jan2-studios.spec.ts; integrated and production verification pending. No quality score or maturity promotion.
