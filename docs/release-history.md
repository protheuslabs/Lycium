# Release tag ancestry

Automated releases use semantic-release on `main`. Published version tags must remain reachable from `main` so semantic-release can identify the last release and choose a new version.

The published `v1.205.0` tag pointed to commit `6ede05dbe06eaaade65516ed4b1838e8522b13c2`, which was not an ancestor of the December 13, 2026 `main` head. The tag's tree matched the divergence-point tree, so the ancestry repair records the tag commit as a merge parent without changing the current `main` tree or moving/deleting the published tag.

Future changes to `main` must preserve release-tag ancestry. Do not force-move a published tag. If branch history is intentionally rewritten, reconnect the existing tag history through a reviewed merge commit before expecting semantic-release to publish again. Merge this repair with a merge commit; a squash merge would discard the ancestry link.

The commit-prefix guard exempts only commits directly pointed to by semantic-version release tags, because those historical subjects have already passed through the release process. All new commits remain subject to the normal prefix rule.
