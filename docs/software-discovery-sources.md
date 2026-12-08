# Software discovery source registry

Updated: 2026-12-07

This registry is a durable starting point for three kinds of work: finding independently useful product opportunities, researching competitive experiences for existing Lycium tools, and finding reusable open-source implementations or technical approaches. Discovery listings are leads. They do not establish demand, accuracy, permissions, licensing, security, or maintenance quality.

## Sources

| ID | Source | Primary use | How to use it | Reliability limits |
| --- | --- | --- | --- | --- |
| DS-001 | [TechRobinhood / MakeFree](https://www.techrobinhood.com/updowndownleftrightleftrightbastart/) | Product discovery; free alternatives | Browse its product and alternative recommendations, then verify each candidate at its product and upstream source. The supplied deep link currently identifies MakeFree. | Newsletter/editorial discovery. The listing is not proof of free terms, privacy, quality, or current availability. |
| DS-002 | [AlternativeTo](https://alternativeto.net/) | Competitive discovery | Search by known product and compare alternatives, platform support, user opinions, and recent activity. | Crowdsourced votes and descriptions can be stale or reflect different user needs. |
| DS-003 | [ForkFree](https://www.forkfree.dev/) | Free/open alternatives; product discovery | Search by paid product or task; use its tested demonstrations and open-source directory as candidate leads. | “Free” and “open-source” claims need independent checks of upstream licensing, limitations, and whether hosted services have paid restrictions. |
| DS-004 | [OpenAlternative](https://openalternative.co/) | Open-source alternatives; implementation discovery | Explore alternatives, categories, repositories, and license labels; follow the project’s upstream repository. | Directory labels and activity summaries can lag upstream. Verify repository license, release/commit state, dependencies, and applicable model/assets separately. |
| DS-005 | [To Be Free](https://tobefree.app/en/) | Free software and local-first product discovery | Search curated tools and collections for low-cost, privacy-oriented options and relevant implementation leads. | Editorial curation is not a substitute for current product terms or authoritative license texts. |
| DS-006 | [Toololis](https://toololis.com/) | Browser tool and UX discovery | Explore by task/category; compare local processing, input/output affordances, and clear limitation messaging. | Directory descriptions may omit edge cases, account requirements, or commercial-use limits. Test the actual product and inspect its own terms. |
| DS-007 | [Toolfolio](https://toolfolio.com/) | Product and competitor discovery | Search categories, curated collections, and agent resources; use product pages as leads. | Listings and promotional placement are not independent quality or demand evidence. |
| DS-008 | [The Web Is Free](https://www.thewebisfree.com/) | Free/open software discovery | Search categories and filter for open-source or self-hostable options, then verify upstream. | Directory metadata is a discovery index; current maintenance and specific license rights must be checked at source. |
| DS-009 | [awesome-tools](https://github.com/kritagyadubey/awesome-tools) | Open-source and free-tier discovery | Review the README/data and follow candidate links to the canonical repository or vendor. Record the checked commit/release when a candidate matters. | A curated list can be stale or use broad “free” labels; each project’s own license and commercial terms govern. |

The initial directory landing pages were reviewed on 2026-12-07. TechRobinhood's supplied deep link resolves to MakeFree in the current browser. Recheck source descriptions and availability when beginning a new research batch; do not treat this review date as verification of every listed product.

## Evidence workflow

For an existing tool, begin with its [metadata entry](tools/metadata/README.md) and the actual Lycium registry, routes, dependencies, and user journey. For a proposed product, begin with its `TOOL-###` specification under [the Mini-SaaS initiative](mini-saas-product-initiative.md). Search the source registry for candidate products and use cases; do not add every discovery to the backlog.

For each serious candidate, capture a dated evidence note that answers:

1. Which learners or educators have the problem, and how often does it occur?
2. What are leading commercial products and strong free alternatives? What do official pricing/help pages say is free, paid, account-gated, usage-limited, export-limited, or unavailable?
3. What recurring user complaints or unmet needs are supported by more than a directory’s own marketing? Separate observed user reports from hypotheses.
4. Which existing Lycium utility, Studio, service, model, or workflow already covers the job? Prefer an extension or composition where it delivers the whole user journey.
5. Is there a maintained browser-compatible library, model, or upstream implementation? Verify the canonical repository, maintenance signals, platform behavior, security posture, and integration cost.
6. What exact license applies to the code, model weights, data, and assets? Check the upstream license and its commercial-use, attribution, redistribution, and copyleft conditions. Directory labels are never sufficient.
7. Can the user journey run locally or with low marginal cost? Record download size, memory, device requirements, paid API use, hosting, and ongoing maintenance when relevant.
8. What is Lycium’s specific advantage for learners, curriculum, privacy, accessibility, or workflow? State it as a testable hypothesis, not a claim of superiority.

Use primary vendor pricing/docs for product limits; canonical repositories and license files for implementation rights; original model cards and dataset/asset terms for ML components; and standards or authoritative scientific sources for correctness. Record source URLs, checked date, exact finding, confidence/limitations, and the next validation step. If no primary evidence was found, mark the claim `UNVERIFIED`.

## Backlog decisions

Discovery does not automatically promote an item. Before scheduling it, assess user demand, independent value, differentiation, existing Lycium overlap, distribution potential, reuse, local/browser feasibility, accessibility, licensing, cost, implementation difficulty, and long-term maintenance. Keep rejected or deferred candidates with a short reason where their discovery is likely to recur. Existing tool findings go in that tool’s metadata; new concepts and shared capabilities go in the linked product specification and initiative roadmap.

## Review cadence

- At the start of each substantive tool review: consult the relevant source types, update dated evidence, and check for duplicate Lycium functionality.
- Each monthly planning cycle: scan a small rotating subset of sources for high-priority tool areas and capture only actionable candidates. No bulk import or backlog growth target.
- Before implementation or release: refresh volatile pricing, account limits, license, model terms, browser support, and maintenance evidence from primary sources.
- Quarterly: audit this registry for stale/dead sources and review deferred candidates; retire sources only with a recorded reason.

These are workflow expectations, not an automated external monitoring service.
