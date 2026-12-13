# Source file size governance

Line count is a review signal, not a design objective. Keep implementations cohesive and judge changes by separation of concerns, complexity, dependency boundaries, testability, and maintenance cost. Do not split a cohesive implementation solely to reduce its line count.

## Thresholds

The automated check reports a soft warning above the first threshold, asks for architectural review above the second, and blocks CI only above the hard limit.

| File category | Soft warning | Architectural review and documented justification | Hard limit |
| --- | ---: | ---: | ---: |
| Ordinary source | 500 LoC | More than 1,000 LoC | More than 1,500 LoC |
| Stylesheets | 800 LoC | More than 1,200 LoC | More than 2,000 LoC |
| Test suites | 1,000 LoC | More than 1,500 LoC | More than 2,500 LoC |
| Complex Studio interfaces | 800 LoC | More than 1,200 LoC | More than 1,800 LoC |
| Runtime engines | 1,000 LoC | More than 1,500 LoC | More than 2,200 LoC |

Files at or below 1,000 lines are not blocked by the ordinary-source policy. The higher category limits recognize that tests, stylesheets, runtime engines, and stateful Studio interfaces can be cohesive and require more supporting code than ordinary modules. A hard limit is a trigger to inspect for real architectural seams; it is not permission to create arbitrary fragments.

## Review process

When a changed first-party file exceeds its category's review threshold, the author must explain why the code is cohesive at its current boundary and identify any meaningful separation considered. A reviewer must assess the explanation alongside complexity, dependencies, testability, and maintenance. Record the rationale and review outcome in the pull request; add a durable architecture decision when it affects shared boundaries or future work.

The checker emits non-blocking GitHub warnings for both soft thresholds and architectural-review thresholds. These warnings must not prevent a deployment that passes the functional and security gates. Only category hard-limit violations fail this size check. The check is separate from production deploy workflows, and soft warnings exit successfully.

## Exempt code

- Generated code is excluded when isolated in generated-output directories, named with `.generated`/`.gen` conventions, or marked with a generated/do-not-edit header.
- Vendored open-source code is excluded only when isolated under a `vendor`, `vendors`, `third_party`, `third-party`, or `__vendor__` directory. Keep its license and provenance notices intact; first-party adapters remain subject to normal thresholds.
- Build output, dependencies, caches, and test artifacts remain excluded as machine-produced output.

Keep generated and vendored code isolated so exclusions are clear and do not hide first-party implementation. Run `pnpm check:loc` for the repository audit and `pnpm test:loc-policy` for threshold and exemption tests. The executable policy lives in [`scripts/check-loc.mjs`](../../scripts/check-loc.mjs), with boundary tests in [`scripts/check-loc.test.mjs`](../../scripts/check-loc.test.mjs).
