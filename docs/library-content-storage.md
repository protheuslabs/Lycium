# Lycium Library content storage

The Library is a first-party content repository. Its reader and search runtime use only static files served from `apps/lycium-web/public/library-data/`; publisher URLs are provenance and citation metadata, never content-rendering dependencies.

## Static repository contract

- `manifest.json` contains publication metadata and edition metadata/table-of-contents trees.
- Each content node points to a Lycium-hosted `contentPath` JSON shard.
- Each edition has a Lycium-hosted `searchIndexPath` JSON file with passages, stable block anchors, and source page references.
- Assets, when individually cleared, are stored under Lycium-controlled paths and referenced through `LibraryAsset` records. External hotlinks are not accepted as runtime assets.
- `LibraryRepository` exposes publication, edition, section, passage, search, asset, and citation operations independently of the reader UI.

The static implementation can be replaced behind the same `LibraryRepository` contract by a PostgreSQL/object-storage adapter. The content model uses publications, editions, hierarchical nodes, typed blocks, passages, assets, and licenses rather than reader-specific page HTML. Reader components have no publication IDs, chapter names, expected page counts, or subject-specific rendering branches.

## Acquisition and import layers

- Acquisition artifacts are retained separately from the static site and identified by source URL, license, filename, and SHA-256 in `docs/library-source-register.json`.
- `scripts/library/import_epub.py` is a format adapter for EPUB package/navigation/content documents. It requires a stable source-config `publicationId`; node IDs are namespaced by publication, immutable edition, and source path so identical titles and internal EPUB paths cannot collide.
- `scripts/library/import_louis_pdf.py` is currently a source profile for this particular PDF's page layout. Chapter/section metadata and source-specific boundary cues are configured in `scripts/library/source-configs/louis-general-chemistry-2022.json`.
- `scripts/library/library_ingest.py` holds shared, format-neutral stable IDs, text normalization, block-to-passage indexing, safe local artifact copying, atomic JSON writes, and manifest merging.
- Both adapters output the same versioned contract and are read by the same repository and reader. The MacEwan Pressbooks EPUB is the second structurally distinct real publication used to verify that contract; no reader changes were needed for it.
- Original-document paths are optional and Lycium-hosted only after the entire source artifact is cleared for redistribution. A source profile can set `edition.originalDocumentPath` to enable the local viewer link. LOUIS's PDF has third-party asset license exceptions, so its original file remains preserved outside the public site; its licensed text normalization is served locally. The source website is never used to render imported text or imagery.

Search indexing operates on normalized blocks independently of their visual renderer. Lists, captions and tables contribute their text to passages, so agent and course-generation consumers can query the same data without reading UI markup.

## Current acquired edition

`louis-general-chemistry-2022-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4` is the current LOUIS edition, normalized from the user-provided PDF. Its ID includes the full source artifact SHA-256 and importer revision. Reimports with a changed source file create a new immutable edition; increment `ingestRevision` in the source profile when normalization semantics change. Prior edition files and citation identifiers remain available, including revisions r2/r3 and the original short-ID edition. Blocks carrying explicit CC BY-NC-SA markers are withheld unless separate Lycium redistribution permission is recorded; historical passage IDs remain as non-searchable tombstones. Its source record is in `docs/library-source-register.json`.

The current import contains 78 hierarchical nodes, 3,724 searchable passages, 778 pages with extractable text out of 779 PDF pages, 6 excluded table-of-contents pages, 384 figure captions, and 53 typed table blocks. Five figure images with explicit CC BY captions are hosted locally; other figure images are omitted because the source includes asset-level license exceptions. The importer withheld 397 explicitly marked blocks and historical passages pending verified redistribution permission. Exact repeated page-edge text is filtered; high-confidence wrapped words and numbered exercises are normalized, while scientific notation is preserved conservatively. Table text is preserved in PDF reading order; cell boundaries may need editorial correction. The import report marks this edition partial and records 276 structured question parts. Page 2 is blank in the supplied PDF. The original acquisition PDF is retained separately and is not redistributed because the full artifact contains third-party asset exceptions.

`macewan-open-textbook-authoring-guide-b4a138c890b1965e92738fb136301cedffb974deb515e6d2cabe234b3227e9bb-r2` is the current MacEwan edition imported from an EPUB under CC BY 4.0. It has 58 nodes and 1,115 searchable passages. Its XHTML headings, paragraphs, nested lists, tables, inline bold/italic/underline formatting, and MathML are normalized into the same local JSON contract. Figures without verified asset-level reuse terms are omitted, while their captions are retained when available; the import is marked `needs-review` to make that limitation visible. Prior edition identifiers remain registered for existing citations.

`Chemistry: Atoms First 2e` from the supplied LibreTexts export is recorded as a candidate but not ingested: its license review found 36.4% of pages with undeclared licensing.

## Re-import

From the repository root, run:

```sh
python3 scripts/library/import_louis_pdf.py \
  "$HOME/Document (Lcl)/Books/louis-general-chemistry-for-science-majors-2022.pdf" \
  --output apps/lycium-web/public/library-data
```

Re-import the second edition from its acquired EPUB and explicit source profile:

```sh
python3 scripts/library/import_epub.py \
  "$HOME/Document (Lcl)/Books/macewan-open-textbook-authoring-guide-2019.epub" \
  --source-config scripts/library/source-configs/macewan-open-textbook-authoring-guide-2019.json \
  --output apps/lycium-web/public/library-data
```

The generated manifest, section shards, search indexes, and approved assets are versioned with the application. Source acquisition artifacts remain preserved separately in the user's Books directory. A future profile may publish an original document only after its complete redistribution rights are verified.
