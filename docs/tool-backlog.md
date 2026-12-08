# Lycium tool backlog

Proposals for new studios and utilities belong here. The [tool development guide](tool-development.md) defines the two categories. For each proposal, record the learner task, the smallest useful version, and what existing tools or libraries could support it. Entries are candidates for future work. The [delivery roadmap](v1-priorities.md) sets the active priorities.

The [Mini-SaaS Product Initiative](mini-saas-product-initiative.md) is the detailed dependency roadmap for its 50 products. Use its product overlap decisions and status to avoid adding a duplicate studio or utility.

Use the [software discovery source registry](software-discovery-sources.md) to research product opportunities, competitors, reusable implementations, and primary-source evidence before promoting new backlog work.

## Proposed studios

| Tool | Learner task | Proposed first version |
| --- | --- | --- |
| **Circuit Studio** | Build simple circuits and predict how changing a component affects current and voltage. | Add an editable schematic for introductory DC circuits with wires, resistors, switches, and an ideal voltage source. Support series and parallel examples and show voltage and current at selected points. Evaluate existing circuit solvers and validate results against hand calculations for the reference examples. |
| **Animation Studio** | Author reusable visual explanations of a process or change for a lesson or demonstration. | Sequence a small set of objects or supported native tool states on an editable timeline. Start with position and opacity changes, play, pause, and deterministic seeking. Reuse the native rendering and playback work planned for Slideshow, which can place a finished animation in a lecture. Use one short educational sequence to test whether a dedicated editor is useful. |

## Proposed utilities

Track implementation candidates and verified completion in the [utility implementation checklist](utility-implementation-checklist.md). Add focused proposals there when they fit Quick Tools and benefit from a standalone page.

## Existing tool improvements

- [Blackboard materials, surfaces, and animation](tool-development.md#blackboard-development-backlog)
- [Native scientific tools and unified lecture playback](course-production/native-tools-and-lecture-player-plan.md)

## Particle Studio follow-ups

Particle Studio V1 is implemented and verified as a seeded two-dimensional hard-disk gas model. The following capabilities are deferred until an instructional requirement justifies them:

- Lennard-Jones molecular dynamics, velocity-Verlet integration, and configurable attractive/repulsive forces.
- Scientifically grounded liquid and solid models; melting, freezing, and evaporation.
- Arbitrary containers, user-drawn barriers, small openings and effusion, semipermeable membranes, and osmosis.
- Local heat sources or sinks, density/temperature probes, and external force fields.
- Dissolution, simplified reaction kinetics, and dynamic equilibrium.
- Speed/energy distributions, exportable experiment measurements, and reusable simulation sequences.
- Molecule Studio visual assets, 3D particle rendering, and deterministically graded laboratory assignments.

Extend the existing Particle Studio document and validated command path only when needed; do not simulate unsupported phases or reactions with scripted particle motion.
