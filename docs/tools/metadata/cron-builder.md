---
tool: cron-builder
name: "Cron Expression Builder"
classification: utility
subject: "General"
route: /utilities/cron-builder
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# Cron Builder

## 2026-12-16 scoped refinement

- Added a configurable count of upcoming schedule occurrences.
- Show the local timezone beside the compact schedule preview.
- TypeScript and targeted ESLint checked. Preview uses the device local timezone.

## 2026-12-23 scoped improvement

References reviewed Dec 23: [Crontab.guru examples](https://crontab.guru/examples.html) (workflow/editor reference: existing expression reuse); [Cronie crontab specification](https://man.archlinux.org/man/crontab.5) (technical standard: named month and weekday fields). Added named month/day values and lists/ranges, and an atomic full-expression Load control; invalid imports retain the existing working schedule. The five-field browser-local scope remains, with no macros/seconds. DST policy needs separate evaluation.

Open-Source Implementations (reference only): [Cronie e082df2](https://github.com/cronie-crond/cronie/tree/e082df2a1bf06baae8100fc641da14a4403b4a40), [src/entry.c](https://github.com/cronie-crond/cronie/blob/e082df2a1bf06baae8100fc641da14a4403b4a40/src/entry.c) parser and [COPYING](https://github.com/cronie-crond/cronie/blob/e082df2a1bf06baae8100fc641da14a4403b4a40/COPYING) reviewed: ISC and BSD notices, per-file provenance. Native daemon and OS dependencies unsuitable for direct browser use; no code copied, no dependency or obligations introduced. Local existing deterministic parser retained.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.

## External references

- [Crontab.guru](https://crontab.guru/) (competitive; first-party page reviewed 2026-12-27, not executed). Five-field schedule editor shows natural-language description and next execution; compare immediate validation, field-specific help and explicit timezone.
- [Cron Helper](https://cron.help/examples) (workflow; first-party page reviewed 2026-12-27, not executed). Common schedules grouped as reusable examples; benchmark loading an example without overwriting an invalid current expression.
- [cron.express](https://www.cron.express/) — competitive/workflow; visual builder, expression mode and next UTC runs shown in its first-party interface description (2026-12-27). Compare mode switching without losing a valid expression and show the next runs in an explicit timezone; not executed.

## 2026-12-30 correctness pass
Against the existing Crontab.guru/Cronie five-field specification and timezone workflow references, UTC now applies to actual schedule calculation rather than only formatting local times. Decimal step syntax is enforced (no JS hexadecimal/exponent/coercion forms). Existing local-calendar mode retained; duplicate DST fall-back occurrences remain outside this pass. Added targeted model and browser regression fixtures; no dependency or upstream code adopted.
