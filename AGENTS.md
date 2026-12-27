# Agent Instructions

## Unattended development and releases

Follow the [unattended release playbook](docs/autonomous-release.md). Release completion means verified in production, not simply committed, opened as a PR, or merged.

Before selecting work, inspect the tool metadata lifecycle and AutoDev eligibility. Code Studio (`code-playground`) is deprecated/frozen; new IDE development belongs in [Runium](https://github.com/jakerslam/Runium). Preserve legacy projects, routes, shared primitives, tests and existing visibility; only bounded critical maintenance or direct release blockers, not routine feature or polish work. Follow the [reference coverage policy](docs/tools/metadata/README.md#reference-adequacy-and-lifecycle) for all tools.

## Integration-first engineering

Lycium follows a strict reuse-first engineering philosophy.

For a new tool, major feature, or foundational subsystem, follow [Open-Source-First Development and Compounding Infrastructure](docs/open-source-first-development.md) before implementing. Check internal primitives first, evaluate complete open-source applications as well as libraries, record the adoption/fork/build decision, and register reusable infrastructure. Avoid speculative abstraction.

Before implementing any new capability, inspect existing repository functionality, dependencies, infrastructure services, and the [shared primitive catalog](docs/shared-primitives.md) so tools reuse established implementations rather than creating parallel audio, PDF, ASR, data, or handoff stacks.

Prefer integrating a reliable existing solution over developing an equivalent internal implementation.

Evaluate compatibility, licensing, security, maintenance, and integration complexity before introducing dependencies.

Do not build custom infrastructure merely for architectural uniformity, theoretical extensibility, or ownership.

Use the smallest amount of custom code necessary to deliver the required educational functionality. Prefer direct integrations over speculative abstraction layers.

When custom implementation is necessary, identify the concrete limitation of existing alternatives that justifies it.

Prioritize complete, functional user journeys over infrastructure sophistication, code volume, or architectural novelty.

Lycium's primary intellectual property and engineering investment should be concentrated in educational content, curriculum organization, course production, learning workflows, and the integration of educational capabilities.

**Compose before implementing. Implement before abstracting. Complete before optimizing.**

## Assessment product work

For SAT/ACT question-bank authoring, review, publication, inventory reporting, or full-length examination changes, start with [`docs/assessments/content-production.md`](docs/assessments/content-production.md), [`docs/assessments/library-research.md`](docs/assessments/library-research.md), the current blueprints, and [`docs/shared-primitives.md`](docs/shared-primitives.md). Reuse the Assessment Engine and Practice Engine. Keep independent-agent review, AI editorial review, human editorial approval, and empirical psychometric validation distinct in provenance and user-facing claims. Never copy official or commercial test questions. Keep full-form availability tied to actual published item counts; label previews and legacy-unverified content honestly, and do not claim calibrated scores or official adaptive routing.

## Source file size governance

Follow [`docs/architecture/loc-governance.md`](docs/architecture/loc-governance.md). Treat the 500-line ordinary-source threshold as a soft warning, not a deployment gate. Use the category-specific thresholds for stylesheets, tests, complex Studio interfaces, and runtime engines. For files above their architectural-review threshold, require reviewer consideration and a documented justification. Do not split cohesive code solely to meet a line-count target. Keep generated and appropriately isolated vendored implementations outside first-party LoC checks. Only hard-limit violations block the size-policy check; soft warnings must remain non-blocking.

## Unified lecture playback

Treat every learner-facing lecture as virtual video, whether its visuals are prerecorded media or deterministically rendered Slideshow scenes. Reuse the existing Lecture Player controller, timeline, and rendering architecture; do not introduce a parallel player or rewrite. Keep authoring and live-presentation capabilities distinct from passive learner playback. Apply the narration, synchronization, and acceptance guidance in `docs/architecture/unified-lecture-playback.md` and `docs/course-production/lecture-narration-checklist.md`.

For Lycium course creation, course review, source-record work, or course-generation behavior changes, use the repo-local course generation skill:

`skills/course-generation/SKILL.md`

The skill is the canonical starting point for agent-authored courses. It includes the Lycium course JSON workflow, source-record requirements, and assessment-only quiz rules.
