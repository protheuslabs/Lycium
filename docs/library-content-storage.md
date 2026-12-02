# Lycium Library content storage

The Library is a first-party content repository. Its reader and search runtime use only static files served from `apps/lycium-web/public/library-data/`; publisher URLs are provenance and citation metadata, never content-rendering dependencies.

## Static repository contract

- `manifest.json` contains publication metadata and edition metadata/table-of-contents trees.
- Each content node points to a Lycium-hosted `contentPath` JSON shard.
- Each edition has a Lycium-hosted `searchIndexPath` JSON file with passages, stable block anchors, and source page references.
- Assets, when individually cleared, are stored under Lycium-controlled paths and referenced through `LibraryAsset` records. External hotlinks are not accepted as runtime assets.
- `LibraryRepository` exposes publication, edition, section, passage, search, asset, and citation operations independently of the reader UI.

The static implementation can be replaced behind the same `LibraryRepository` contract by a PostgreSQL/object-storage adapter. The content model uses publications, editions, hierarchical nodes, typed blocks, passages, assets, and licenses rather than reader-specific page HTML.

## Current acquired edition

`louis-general-chemistry-2022` is normalized from the user-provided LOUIS PDF. The source artifact is preserved outside the public site and is identified by SHA-256 `7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605`. Its source record is in `docs/library-source-register.json`.

The current import contains 78 hierarchical nodes, 3,271 searchable passages, 778 pages with extractable text out of 779 PDF pages, 386 figure captions, and 53 typed table blocks. One figure image with an explicit CC BY caption is hosted locally; other figure images are omitted because the source includes asset-level license exceptions. Table text is preserved in PDF reading order; cell boundaries may need editorial correction. The import report marks this edition partial and lists extraction/layout review warnings. Page 2 is blank in the supplied PDF.

`Chemistry: Atoms First 2e` from the supplied LibreTexts export is recorded as a candidate but not ingested: its license review found 36.4% of pages with undeclared licensing.

## Re-import

From the repository root, run:

```sh
python3 scripts/library/import_louis_pdf.py \
  "$HOME/Document (Lcl)/Books/louis-general-chemistry-for-science-majors-2022.pdf" \
  --output apps/lycium-web/public/library-data
```

The generated manifest, section shards, and search index are versioned with the application. The original PDF is not copied into the web bundle.
