# Unattended releases

The test of autonomous development is verified changes reaching users while the owner is away. A commit, open PR, or successful build is not a release.

## Roles

- **Contributor:** Dot, Grok, Codex, or a person can work from an isolated branch. Each PR records its authoring mode, user-facing changes, affected routes or modules, test evidence, and rollback scope. Contributors do not need deployment credentials, merge authority, or authority over another contributor's branches.
- **Release owner:** One authorized coordinator reconciles the queue at the start and end of each cycle. Review only permitted PRs, publish the merge decision with evidence, serialize merges, and own post-merge verification. The tool and CI schedules share the same repair budget and must not work on the same blocker simultaneously.
- **Repository and deployment system:** CI checks the code, GitHub enforces branch rules, and Pages publishes from main. An agent cannot replace these checks with its own assurance or grant itself more access.

## Release checklist

| Stage | Evidence required |
| --- | --- |
| Implemented | Scoped commits, affected surfaces, quality and reference metadata where relevant, and explicit verification plan. |
| Verified locally | Test outcomes, changed behavior, and exact commit. Check desktop/mobile and workspace variants where applicable. |
| Ready to merge | Fetch current base and candidate head. Verify the CI merge tree and exact checked revisions. Build, typecheck, required checks, and all affected tests must pass; unknown or skipped affected tests block. |
| Merged | Merge through the repository's normal merge endpoint using the expected head. Recheck base and rules immediately before merging; stop if evidence is stale, an approval is required, or another merge changed main. Record the actual resulting SHA. |
| Live | Match a successful production deployment to the merged SHA (or a verified descendant), verify the served build marker, and smoke-test the changed behavior on production. A failed deployment stays open in the release queue. |

Keep the full suite in place. Lycium's optional-failure exception applies **only** to registered tool-polish batches and only after the exact-main comparison proves the same unrelated failure: project, spec, test title and failure signature must match in comparable environments. A clean targeted check cannot override a required or unclassified failure. Never weaken a test, modify branch protections, bypass a required check, or dismiss a regression as a flaky test.

## Browser evidence

Keep one route per smoke case unless the behavior actually crosses routes. Wait for the page's interaction-ready signal, not a sleep or its initial HTML. Record outcomes by test name and browser profile; an absent failure line is not positive evidence. Read the failing steps and traces before a retry. The full suite still runs in its existing shards and rolls up to the same check. CI keeps short-lived traces only for the synthetic utility release suites; do not publish full traces from authenticated production sessions or any test using real credentials or data.

Separate CI repairs from feature work and their quotas. Attempt one bounded repair on a directly blocking failure during a cycle, then verify or record the blocker and next diagnostic. Do not spin on reruns or repeatedly refresh against moving main. Keep a short, recoverable queue and continue independent verified work when reasonable.

## Weekly scorecard

Count verified production improvements, independently evidenced competitive gaps closed, and days a release spent blocked. Separately record implemented, verified locally, awaiting CI, merged, deployed, and blocked counts, with build/merge evidence and Native Dot, Codex, Grok, or mixed attribution. Do not count documentation or routine CI repair as a tool improvement.

When onboarding another bot, start with branch and PR access only. Use identical checks, the same release owner and explicit repository opt-in. Do not copy production tokens, publish credentials or infer permissions from this playbook. After a month, judge the process by shipped improvements and release age, not PR volume.

## Proving transfer to another app

Before giving more bots release responsibilities, run this process on an explicitly approved second app with a different stack. Keep the shared contract small: candidate identity, check results, authority, deployment identity and verified user behavior. Keep test runners, release providers, and app-specific checks behind adapters instead of assuming every app uses Lycium's stack.

A pattern goes into the shared primitive catalog only after real reuse justifies it. Record both consumers, their genuinely common interface, local constraints, and independent contract tests. Keep product-specific choices local. Promote a primitive into an InfRing v2 protocol proposal only after independent integrations agree on where the boundary belongs.

## Distribution is a separate milestone

A merged or deployed application is not automatically approved for public discovery. Record actual production verification and human-reviewed maturity evidence, then propose a release decision through the process in [Progressive release visibility](release-visibility.md). Agents may propose a scoped regression suppression with verified production evidence. They must not invent ratings or apply public promotions without the configured approval. Keep the portfolio freeze in force.
