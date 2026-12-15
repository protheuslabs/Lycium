# Edition-matched cover enrichment

Library cover records are ordinary edition-scoped `LibraryAsset` entries. The publication points to one with `coverAssetId`; the existing `scripts/library/import_to_supabase.mjs` importer uploads that asset and assigns the `cover` asset kind. Do not create a separate cover database or upload path.

## Prepare a cover

Use an original PDF already acquired for the exact edition. First inspect the publication's cover-specific rights notice; rights for the book's text do not automatically prove that third-party cover artwork can be redistributed. Only run the command after identifying an authoritative rights statement for the cover image itself.

```sh
node scripts/library/extract_pdf_cover.mjs \
  --manifest scripts/library/source-configs/<import-manifest>.json \
  --publication <publication-id> \
  --edition <edition-id> \
  --pdf /path/to/exact-edition.pdf \
  --page 1 \
  --rights-evidence https://publisher.example/edition-rights \
  --rights-note "Cover artwork is explicitly covered by the edition license." \
  --license "CC BY 4.0" \
  --license-url https://creativecommons.org/licenses/by/4.0/ \
    --attribution "Author, Title, CC BY 4.0." \
    --output apps/lycium-web/public/library-covers/<edition-cover>.jpg
```

The command uses the installed Poppler `pdftoppm` renderer, scales the selected page to at most 1800 pixels on its longest side, and writes an optimized JPEG to the chosen path (normally `apps/lycium-web/public/library-covers/`). It updates the supplied import manifest with the asset and `coverAssetId`, retaining both the cover SHA-256 and original PDF SHA-256 in the asset metadata. It refuses to replace a different already-referenced cover implicitly. `--output` is useful for temporary, non-import test renders.

The output remains a local import artifact until the established importer is run. Do not treat a locally rendered image as a production cover, and do not upload covers whose image-specific redistribution rights are unclear. Existing external cover assets and the ordinary typographic fallback continue to work.

## Verify

Run `node --test scripts/library/extract_pdf_cover.test.mjs`. For a publication batch, inspect the updated manifest and validate that each cover is edition-matched, has a rights evidence URL, accurate attribution, and a reproducible source-document fingerprint before invoking the existing import workflow.
