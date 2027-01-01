---
tool: password-generator
name: "Password Generator"
classification: utility
subject: "General"
route: /utilities/password-generator
priority: standard
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-16
---

# Password Generator

## User journey and scope

Generate a password, passphrase, or numeric PIN locally; reveal or mask it; copy one result; or create a bounded batch for manual use. The tool does not store credentials, submit them to a service, or estimate resistance using a breached-password corpus.

## Existing implementation

- Uses browser `crypto.getRandomValues()` with rejection sampling for bounded integer selection; no `Math.random()` or remote generation.
- Password, passphrase, and PIN modes support local batch generation and explicit copy/download actions.
- Entropy is theoretical and assumes the displayed generation model. It is not a crack-time prediction or account-policy validator.
- Current passphrase word list is a bundled 160-word list; generated passphrases are not compatible with Diceware's larger published word lists.

## 2026-12-16 scoped refinement

- Password mode now optionally guarantees at least one character from every selected character set. The default is enabled; generation uses cryptographic rejection sampling over the configured pool.
- The entropy estimate accounts for the character-set inclusion constraint instead of reporting the unconstrained pool estimate.
- Replaced the inline result row with a responsive, theme-token result card and compact reveal, regenerate, and copy controls.
- Client-only random initialization avoids rendering secret material on the server and prevents server/client hydration mismatches.
- Verification: six deterministic model tests, TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (2 cases) passed. The route was visually inspected at desktop width.

## External references

- [MDN: `Crypto.getRandomValues()`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) — browser cryptographic randomness API used by the existing generator.

- [Bitwarden generator](https://bitwarden.com/help/generator/) — **competitive; reviewed 2026-12-27.** Password/passphrase controls and separator options; keep constraints explicit and outputs ephemeral.
- [1Password generator](https://1password.com/password-generator) — **competitive; reviewed 2026-12-27.** Random, memorable and PIN choices; retain clear modes and disclose which constraints apply.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Implementation decision

- The current bounded generator is small and browser-native. No new dependency or copied implementation was needed for this scope. Random generation remains entirely client-side.

## Next review

Review the bundled passphrase list and entropy assumptions against an established word-list standard before making stronger security claims. Add a human-reviewed privacy/security assessment; this pass does not assign a maturity score.

## 2027-01-01 local workflow pass

Existing Bitwarden and 1Password generator documentation provides an ephemeral-output and configuration-control benchmark. Invalid zero-character-set configurations previously retained copyable stale values; changing options now invalidates output and batch, prevents generation/copy while invalid, and recovers when valid. Batch results have an explicit show/hide control so a user can conceal generated values while retaining the same batch for authorized copy/download. Empty results no longer appear as masked phantom secrets. This is visual concealment, not encrypted storage or clipboard protection. No changes to Web Crypto generation, persistence, word list, network behavior or dependencies. Dimensions: functionality, usability, privacy. Model tests passed; two scoped regression flows in jan1-dev.spec.ts, browser/deployment pending. No rating promotion.
