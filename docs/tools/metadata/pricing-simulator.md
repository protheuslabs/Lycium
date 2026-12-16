---
tool: pricing-simulator
name: "Pricing Simulator"
classification: utility
subject: "Business & Finance"
route: /utilities/pricing-simulator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
---

# Pricing Simulator

## External references

- [Stripe SaaS business guide](https://stripe.com/en-ca/guides/atlas/business-of-saas) — Explains the constant-churn lifetime model; Lycium uses gross profit per customer.

## 2026-12-16 compact utility refinement

Adds responsive projection cards, retained-customer estimates and explicit zero-churn handling. Lifetime gross profit uses unit margin divided by churn.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.
