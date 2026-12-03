# Agent Instructions

## Integration-first engineering

Lycium follows a strict reuse-first engineering philosophy.

Before implementing any new capability, inspect existing repository functionality, dependencies, infrastructure services, and established open-source implementations.

Prefer integrating a reliable existing solution over developing an equivalent internal implementation.

Evaluate compatibility, licensing, security, maintenance, and integration complexity before introducing dependencies.

Do not build custom infrastructure merely for architectural uniformity, theoretical extensibility, or ownership.

Use the smallest amount of custom code necessary to deliver the required educational functionality. Prefer direct integrations over speculative abstraction layers.

When custom implementation is necessary, identify the concrete limitation of existing alternatives that justifies it.

Prioritize complete, functional user journeys over infrastructure sophistication, code volume, or architectural novelty.

Lycium's primary intellectual property and engineering investment should be concentrated in educational content, curriculum organization, course production, learning workflows, and the integration of educational capabilities.

**Compose before implementing. Implement before abstracting. Complete before optimizing.**

For Lycium course creation, course review, source-record work, or course-generation behavior changes, use the repo-local course generation skill:

`skills/course-generation/SKILL.md`

The skill is the canonical starting point for agent-authored courses. It includes the Lycium course JSON workflow, source-record requirements, and assessment-only quiz rules.
