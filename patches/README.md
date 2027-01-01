# Pinned upstream fixes

## citeproc 2.4.63

Upstream: https://github.com/juris-m/citeproc-js (npm release `citeproc@2.4.63`, locked tarball integrity in `pnpm-lock.yaml`). Frank Bennett, copyright 2009–2019. The installed `LICENSE` and source header offer CPAL 1.0 or later / AGPL 3.0 or later (the npm manifest's AGPL-1.0 label differs from the actual notice). This patch preserves the upstream copyright and license files; see https://opensource.org/license/cpal_1-0 and https://www.gnu.org/licenses/agpl-3.0.html. The modified upstream source is reconstructable from the pinned release and this published patch.

In the production bundle, a minifier combines the outer range-loop initialization and `listify()` call. Before this fix, `listify()` shared the caller's loop cursor, so the nested call overwrote it and left the first complete page range unparsed. Chicago's range formatter then accessed a null or stale regex match. Keep the inner loop cursor local; apply Chicago adjustments only to parsed ranges. This preserves the original Chicago page-range rules rather than substituting expanded ranges or stale APA output.

Verification: `citationJsEngine.test.ts` and `e2e/citation-formatter.spec.ts` assert 41–50 and Chicago-shortened 123–29, journal fields and website formatting without alerts. Reassess/remove the patch when upgrading citeproc or the production bundler; rerun the production-browser regression before doing so. No dependency version changes.
