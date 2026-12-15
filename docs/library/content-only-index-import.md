# Content-only Library index imports

The standard Library importer publishes bibliographic records, editions, content
structure, passages, and assets. For enriching an already-published edition, use
the constrained `--content-only` mode so an indexing pass cannot re-upload a PDF
or rewrite publication metadata.

```sh
node scripts/library/import_to_supabase.mjs \
  --manifest /path/to/manifest.json \
  --data-root /path/to/data \
  --publication existing-publication-id \
  --content-only
```

This is a dry run. Review the manifest and validation output before applying it.
The apply form requires the existing authorized Supabase environment and adds
`--apply`:

```sh
node scripts/library/import_to_supabase.mjs \
  --manifest /path/to/manifest.json \
  --data-root /path/to/data \
  --publication existing-publication-id \
  --content-only \
  --apply
```

Before writing, the importer verifies that the selected publication and each
selected edition already exist and are published. It then upserts and verifies
only `library_content_nodes` and `library_passages`. It does not write source
records, publications, editions, or assets; it does not upload or remove storage
objects, change current editions, or alter covers. The existing full import path
is unchanged when `--content-only` is omitted.

## OpenStax Introduction to Business index candidate (2026-12-13)

The production edition was audited read-only and matched to its official
OpenStax PDF by SHA-256. The local extraction produced 391 outline nodes and 742
page passages. A dry run through the constrained importer validated all rows
with zero asset records. Production content was not changed: extraction remains
review-required, and publication requires the established authorized main-branch
workflow after review.
