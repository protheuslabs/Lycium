# Open-Source-First Development and Compounding Infrastructure

**Scope:** Apply this before implementing a new tool, a major feature, or a foundational subsystem. A small bug fix or routine polish pass does not need a new search unless it introduces a substantial capability or dependency.

**Objective:** Deliver the best working software with the least unnecessary engineering. Original implementation is not a measure of quality. Reuse mature infrastructure when it fits; write original code when it offers a meaningful advantage.

## Before implementation

1. **Look inside Lycium first.** Search the [shared primitive catalog](shared-primitives.md), tool registry, existing implementations, and infrastructure services. Record candidates, what they already cover, and any concrete gaps. Compose existing capabilities before introducing replacements.
2. **Research open source beyond libraries.** Consider maintained, complete applications as integration or fork candidates as well as individual packages. Compare direct adoption, integration through an adapter, a maintained fork, and an original implementation as applicable. A visual or competitive reference is not evidence that its code can be reused.
3. **Verify candidates at a specific version or commit.** Use primary sources such as the upstream repository, license files, releases, and documentation. Record:
   - **Rights:** Commercial use, modification, and redistribution under the intended delivery model; applicable obligations for dependencies and bundled assets; required notices, attribution, and any source-disclosure obligations. Public source availability alone is not permission. Exclude unresolved candidates from adoption.
   - **Maintenance and security:** Release and maintainer activity, outstanding security advisories and update path, dependency health, and the permissions or data the software requires.
   - **Architecture and fit:** Boundaries, testability, integration and migration cost, supported browsers and mobile constraints, accessibility and performance, and deployment requirements. Verify relevant Lycium constraints, including static Pages export and local-first behavior where applicable. Check any required servers, paid services, or external data processing instead of assuming parity.
4. **Record the decision before committing to a path.** For new tools and substantive tool improvements, use the existing metadata or spec’s [Open-Source Implementations section](tools/metadata/README.md#open-source-implementations); for other subsystems, use the architecture decision record or relevant PR description. Do not create a parallel tracking system. Include the user workflow, internal candidates, linked external candidates and versions, findings and unknowns, the chosen approach, why the alternatives lost, and verification criteria. Keep the research proportional; relevance matters more than the number of candidates.

## After selecting an approach

- **Adopt or integrate** when the dependency's track record and fit outweigh its cost and maintenance burden. Keep the integration boundary clear. Do not add a dependency just to satisfy this policy.
- **Reuse selected source** when the license permits it and a self-contained module is a better fit than the full dependency. Keep the revision and source paths, required licenses and notices, any local changes, and an upstream update and security-review plan.
- **Fork** only when there is a specific reason integration or upstream contribution will not suffice. Preserve licenses, copyright, notices, and upstream attribution. Record the upstream repository and starting revision, how the patch set is tracked, who owns synchronization, how security updates are monitored, and how upstream changes are tested and brought in.
- **Build** when available options cannot meet important requirements or original work provides a concrete advantage. Name that advantage and keep the custom surface as small as possible.

## Make the next tool easier to build

- Identify capabilities that may serve more than one tool or product. Record plausible next consumers without generalizing for users that do not exist.
- Extract a shared primitive when real consumers or concrete approved use cases justify its interface. Give it independent tests, a documented API, and clear dependencies and ownership. Keep product-specific UI and policy out of shared runtime code.
- Register newly adopted shared infrastructure and newly developed primitives in the [shared primitive catalog](shared-primitives.md). Include the implementation location, interface, known consumers, dependency and license notes, runtime constraints, and verification.
- Each substantial pass should leave a concrete benefit for the broader software suite: a reusable capability, a better shared interface or test, an upstream contribution, or a documented decision that prevents duplicate work. Do not force an abstraction merely to produce one.
