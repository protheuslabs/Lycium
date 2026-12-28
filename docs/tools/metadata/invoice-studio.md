---
tool: invoice-studio
name: "Invoice Studio"
classification: utility
subject: "Business & Finance"
route: /utilities/invoice-studio
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-13
reference_minimum: 5
---

# Invoice Studio

## Core job and baseline

A freelancer should be able to create a real invoice, put it down, return to the draft, and send a clean PDF. At `375560d`, the tool had parties, line items and totals, but no invoice number, dates, saved draft, or independent document. “Print / Save PDF” directly called `window.print()` on the utility page. That is an estimate-style form, not the full create-to-deliver workflow its name suggests. This pass does not assert full SaaS parity.

## Design and competitive references (2026-12-13)

- **Primary workflow/competitor:** [Invoice Generator](https://invoice-generator.com/) and its [help](https://invoice-generator.com/help). Public interface and docs expose dates, parties, item quantities/rates, totals and a direct download, with browser storage documented. Use a visible download action and a one-sitting path from blank form to document. Its desktop/mobile workflow was not independently submitted or downloaded.
- **Competitor:** [Zoho Invoice creation guide](https://www.zoho.com/us/invoice/help/invoice/new-invoice.html). Its exact invoice-number and date fields establish the minimum document identity to support. Commercial workflow reference only; no source reused.
- **Visual reference:** [Invoice Ninja templates](https://invoiceninja.com/invoice-templates/) and [invoice workflow docs](https://invoiceninja.github.io/docs/user-guide/invoices). Preview separates the customer-facing document from the editing controls; group parties, amounts and dates consistently. Publisher imagery/docs, not a hands-on account test. No reuse of code, templates or branding; Invoice Ninja is source-available, not a permissive implementation choice.

## Open-Source Implementations

- **Direct dependency integration, existing dependency:** [pdf-lib v1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1), [MIT](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md). Reviewed `src/api/PDFDocument.ts`, `src/api/PDFPage.ts` and the [package manifest](https://github.com/Hopding/pdf-lib/blob/v1.17.1/package.json). The already locked browser package supplies paginated document creation, text, borders and download bytes. Resolved direct runtime dependencies reviewed: `@pdf-lib/standard-fonts` and `@pdf-lib/upng` MIT, `pako` MIT/Zlib, and `tslib` 0BSD. Retain existing package notices. Load on demand; no source copied, new dependency, lockfile changes or fork. A standard font constrains export to supported Latin characters; unsupported input fails visibly.
- **Reference-only, application alternative:** [InvoicePlane 862832c](https://github.com/InvoicePlane/InvoicePlane/tree/862832c2fe7fe4db8622cba49087df1926473530), [license/trademark notice](https://github.com/InvoicePlane/InvoicePlane/blob/862832c2fe7fe4db8622cba49087df1926473530/LICENSE.txt), [manifest](https://github.com/InvoicePlane/InvoicePlane/blob/862832c2fe7fe4db8622cba49087df1926473530/composer.json). Reviewed `application/modules/invoices/controllers/Invoices.php` and `application/modules/invoices/views/view.php`; the application is MIT with separate trademark terms. Server-side PHP/session-backed workflow is incompatible with a browser-only no-account tool; no use of its code or dependencies. Existing PDF infrastructure is the smaller viable adoption.

## Capabilities and evidence

- **Implemented:** Service-to-client form, editable optional taxes, due date and notes, paper-style preview, local draft restore, and download of a standalone multi-page PDF. One locally saved draft; no account or backend. Currency codes do not imply conversion.
- **Implemented:** Integer arithmetic rounds each line to cents then taxes the subtotal once. No jurisdiction-specific tax advice, exemptions or multiple rates. Reject missing or invalid values rather than replacing them with defaults.
- **Intentional exclusions:** Online payment, sending, tax compliance, invoice numbering across devices and recurring billing. Next high-value candidate: full-script fonts and multi-draft history/export after validating real use. No quality-score promotion based on this pass.
- **Verification:** `invoiceStudioModel.test.ts` covers decimals, invalid values, draft restoration and pagination; `invoice-studio.spec.ts` exercises the actual draft-to-PDF workflow across browser profiles. Production deployment stays pending until Pages and the live route are verified.


## External references

- [Zoho Invoice](https://www.zoho.com/invoice/) — competitive; documents invoice/reminder/payment workflows; compare explicit draft and paid states only when user-controlled status is supported (no simulated payments).

- [Invoice Generator](https://invoice-generator.com/help) — competitive; Documents downloadable PDF, reusable templates and local draft storage; benchmark a no-account workflow with explicit backup and predictable export.
- [Wave invoices](https://support.waveapps.com/hc/en-us/articles/208621656-Create-an-invoice) — competitive/workflow; Documents named customer and item lookup plus unique invoice numbers; prioritize reusable local client and item records with editable invoice IDs.
- [Invoice Ninja](https://invoiceninja.com/invoicing/) — competitive/visual; Documents realtime PDF preview, branding and line-item tax; keep preview precisely synchronized with PDF and label taxes consistently.
- [Stripe Invoicing](https://stripe.com/invoicing) — adjacent competitive/workflow; public preview shows due date, invoice PDF, paid amount and outstanding balance. Benchmark manual payment status and aging without pretending payment-processing integration exists.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## 2026-12-17 portfolio consolidation

Added local clients, invoice sequence, payment status and templates. Status is stored by invoice number on this device.


## 2026-12-28 scoped workflow refinement

Wave and Invoice Generator documented repeatable invoice entry/number workflows remain relevant. Added line duplication with new identity and independent quantity/rate edits, and corrected manual payment-state keys to normalize surrounding whitespace and automatic numbering to skip both the current invoice number and recorded payment-state numbers. This is local bookkeeping, not globally unique or synchronized numbering. Existing draft/resources model reused with no dependencies or imported code. Route coverage verifies status, new number, independent copies and saved draft; independent production verification pending.
