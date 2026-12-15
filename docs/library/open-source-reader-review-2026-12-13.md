# Library Reader Implementation Review - 2026-12-13

This is a focused reuse assessment for a future EPUB reader. It does not authorize adding a dependency or replace the current PDF.js reader.

## Candidates reviewed

| Candidate | Reviewed source/version | License evidence | Relevant capabilities | Assessment |
| --- | --- | --- | --- | --- |
| [epub.js](https://github.com/futurepress/epub.js) | Repository `master`; package metadata reports `epubjs` 0.3.93 (reviewed 2026-12-13) | Upstream `license` file contains the FreeBSD 2-Clause terms. Preserve its copyright and license notice in source/binary distributions. The package dependency tree and bundled assets still require a separate audit. | Browser parsing/rendering, pagination and continuous flow, section navigation, hooks, and persisted reader state APIs. Scripted publication content is disabled by default; upstream explicitly warns that enabling it makes the sandbox insecure. | Best first integration candidate for a browser EPUB reader because it is a focused renderer and can run client-side. Prototype against representative EPUB 2/3 files, accessibility, annotations/CFI stability, CSP/iframe isolation, and package dependencies before adoption. Do not enable publication scripts. |
| [Readium TypeScript Toolkit](https://github.com/readium/ts-toolkit) | Repository `develop` (reviewed 2026-12-13; branch is moving and must be pinned before implementation) | Upstream `LICENSE` identifies BSD 3-Clause, copyright Readium Foundation. Audit any distributed assets and transitive dependencies separately. | TypeScript toolkit for EPUB and other publication formats; positioned as building blocks for a reader rather than a complete Lycium UI. Readium Web also separates reader-side TypeScript tooling from server-side publication/resource delivery. | Keep as a standards-oriented alternative if epub.js fails interoperability, accessibility, or position-model requirements. Upstream Readium Web describes the project as work in progress, and its server-oriented pieces are unnecessary for Lycium's current static/browser-first deployment. |

## Decision and next evidence

No dependency is adopted in this review. PDF remains the authoritative format and the current PDF.js implementation remains in place. EPUB support should be an additional edition asset format, not a conversion that replaces the original artifact.

Before selecting an implementation:

- Pin the exact source commit and package version, then review the package and transitive dependency licenses.
- Test EPUB 2 and EPUB 3 samples, right-to-left and vertical writing where applicable, malformed archives, remote resources, scripted content, and oversized inputs.
- Verify navigation, reflow preferences, reading-position persistence, stable annotation anchors, text selection, search, keyboard interaction, and screen-reader behavior in Lycium's deployment model.
- Measure bundle impact and avoid loading the renderer on PDF-only paths.
- Preserve publication and edition identity, extracted cover provenance, and any publisher-specified rights; code licensing does not grant rights to EPUB content.

## Sources

- epub.js README and API: <https://github.com/futurepress/epub.js/blob/master/README.md>, <https://github.com/futurepress/epub.js/blob/master/documentation/md/API.md>
- epub.js license and package metadata: <https://github.com/futurepress/epub.js/blob/master/license>, <https://github.com/futurepress/epub.js/blob/master/package.json>
- Readium Web overview: <https://github.com/readium/web/blob/main/README.md>
- Readium TypeScript Toolkit and license: <https://github.com/readium/ts-toolkit>, <https://github.com/readium/ts-toolkit/blob/develop/LICENSE>

The upstream branch names above are evidence locations, not immutable revisions. Pin commit SHAs before any code or binary adoption.
