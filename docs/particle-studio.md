# Particle Studio V1

Particle Studio is a standalone and embeddable two-dimensional hard-disk gas sandbox. Its native document schema and deterministic physics live in `apps/lycium-web/src/components/Particle/`; the renderer uses Canvas 2D, and saved standalone experiments use IndexedDB through the existing document start experience.

## Native document

A Particle Studio document has `version: 1`, a stable `id`, `title`, `description`, and `seed`; a bounded `container`; one or more `populations`; `divider` and fixed `simulation.timeStep` settings; `display` and `playback` preferences; and optional `initialParticles` for deliberate collision examples. Ordinary authoring uses seeded high-level population placement (`random`, `left`, or `right`) and does not require manually authored coordinates. Explicit initial particles are useful for small reproducible examples. Documents are JSON-importable/exportable, locally saved, duplicated, renamed, and deleted. Runtime position and velocity changes are not written into the authored document during ordinary playback.

The deterministic core uses a seeded Gaussian initial velocity distribution, a fixed timestep, mass-aware elastic hard-disk collisions, reflecting exterior walls, an optional divider, and bounded substeps. It rejects invalid dimensions, density, overlap, non-finite values, and unsupported counts or speeds. The six built-in documents are Gas in a Box, Diffusion, Heating a Gas, Gas Compression, Heavy and Light Particles, and Elastic Collision.

## Measurements and assumptions

The readout includes count, container area, number density, mean speed, total and mean kinetic energy, mean translational kinetic temperature, wall impacts, elapsed simulation time, and measured two-dimensional pressure. Pressure is computed from accumulated momentum transfer at the exterior walls over a 0.5 reduced-time sampling window, divided by the 2D container perimeter and the sampling interval. Internal divider impacts are not counted as external pressure.

The particles are idealized 2D hard disks in reduced units. The kinetic temperature equals mean translational kinetic energy per particle with the reduced Boltzmann constant set to one. These values are not Kelvin, joules, molecular speeds, or pascals. Container width adjustment is a geometric resize rather than a moving-piston or adiabatic compression model. The model has no attractive forces, molecular structures, chemical reactions, phase changes, or third dimension.

## Embedding and authored cues

Use the existing native route `/embed/particle-studio` and the shared `NativeApplicationEmbed` host. Supply `particleDocument`, optional `particleSequence`, and the existing nested permissions/theme. The embed removes standalone file and population controls in readonly mode. State callbacks return the document ID, elapsed time, particle identity/population/position/velocity tuples, and measurements. The protocol permits up to 96 KB for Particle Studio state messages so a supported 300-particle state can be reported; other application message limits are unchanged.

Slideshow applications use stable `lineageId` values. The sentence cue operation is `{ "type": "particle", "command": ... }`. Supported bounded commands are `play`, `pause`, `reset`, `advance` (0–100,000 fixed steps), `set-divider`, `set-temperature` (0–50 reduced units, optionally for one population), `set-measurements`, and `set-velocity-vectors`. The full operation sequence is capped at 120 commands. The editor's lecture-script panel can add common play/pause, divider, display, and fixed-step cues. When the authored sequence is extended, compatible changes preserve current particle identities and state. When the sequence is rewound or changes branch, it reconstructs from the original document and replays commands; fixed-step sequences therefore reproduce exact endpoints. For repeatable lecture seeking, use explicit `advance` cues. Realtime play/pause cues depend on wall-clock duration and do not reproduce the same intermediate state after a seek.

Parent permissions remain authoritative. A cue-driven application becomes readonly, and nested interaction/assistance cannot be raised beyond permissions granted by its host.

## Instructional benchmark

The Slideshow start page offers **Kinetic theory and diffusion**, a six-scene demonstration covering a microscopic gas model, particle motion, pressure from wall impacts, kinetic temperature, diffusion, and model limits. The diffusion scene embeds the Diffusion document and uses fixed-step cues before and after divider removal. This enables a deterministic comparison of state continuity and backward seeking without changing existing course content.

## Current limits and follow-up

Not implemented in V1: Lennard-Jones dynamics, continuous interparticle forces, liquids/solids or phase transitions, user-drawn boundaries, effusion, membranes/osmosis, localized heat sources/probes, force fields, dissolution, reaction kinetics/equilibrium, distribution charts, measurement exports, Molecule Studio assets, reusable simulation sequences, 3D, and graded laboratory assignments. These are tracked in [`tool-backlog.md`](tool-backlog.md#particle-studio-follow-ups).
