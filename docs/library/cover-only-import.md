# Registering authentic Library covers

Cover images are edition-specific assets. Store an authentic publisher cover or
an authorized rendering of the exact edition's original cover page, and retain
the source PDF fingerprint, cover fingerprint, license evidence, attribution,
and transformation details in the candidate manifest.

## Constrained registration

The regular Library importer supports `--covers-only` for adding a cover to an
already-published current edition. It requires an explicit publication ID and
does not rewrite publication or edition metadata, upload document binaries, or
touch managed storage. It writes the cover asset metadata, updates the
publication's cover pointer, and reads both back for verification.

Local dry-run:

```sh
bash scripts/library/run_cover_import.sh validate \
  scripts/library/source-configs/hefferon-cover-only.json \
  hefferon-linear-algebra-4e
```

The `Import Library to Supabase` GitHub Actions workflow has a `covers` mode.
It is available only on `main`, retains the required typed `IMPORT`
confirmation, restricts cover manifests to `scripts/library/source-configs`,
and repeats the import to demonstrate idempotency. Use that authorized workflow
after the cover artifact and metadata have passed review and reached `main`.

The default `full` mode is unchanged. Cover mode requires the target publication
and current edition to already be published, accepts only public JPEG, PNG, or
WebP cover assets hosted at an immutable Lycium GitHub revision URL, requires
the edition/license validation to pass, and rejects managed-storage paths.

## Verified candidate: Hefferon Linear Algebra, Fourth Edition

- Production publication and current edition IDs were confirmed read-only in
  Supabase; no cover pointer currently exists.
- The exact PDF was retrieved from Wikimedia Commons, identified as 525 pages,
  and fingerprinted as SHA-256
  `5240f2782e645bc6351ad9eba69d8c19500142a5cca9c90450c17b3765a1a400`.
- The first page was visually inspected and identifies *Linear Algebra*, Jim
  Hefferon, Fourth Edition. It was rendered without cropping or artwork edits
  to a 675 x 832 JPEG, 34,832 bytes, SHA-256
  `be0c2b2736bb05f1c71d65a9073cdf0468c64c292a3f892459d6ea783f12b511`.
- Wikimedia Commons records the exact edition PDF under CC BY 3.0 US and GFDL
  1.2 or later. The CC BY grant permits commercial redistribution with
  attribution. The cover is a page rendering of that licensed edition, not a
  separately sourced image.
- The image is committed at the immutable URL in the source-config manifest.
  The source-config dry-run validates one cover asset and no document assets.
- The cover is prepared but not yet registered in production; registration
  requires the main-branch workflow after merge. No production data or storage
  was changed in this development pass.

Focused integration test:

```sh
pnpm test:library:cover-import
```
