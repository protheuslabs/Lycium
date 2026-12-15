# Prose Fiction Search Index Validation - 2026-12-14

## Scope

This is a content-only enrichment for the already published edition `obp-0187-prose-fiction-pdf-2019`. It does not alter publication or edition metadata, upload the PDF, or consume managed storage.

## Exact-edition evidence

- Publication: *Prose Fiction: An Introduction to the Semiotics of Narrative*, Ignasi Ribo (2019), Open Book Publishers, DOI `10.11647/obp.0187`.
- Edition: `obp-0187-prose-fiction-pdf-2019`, ISBN `978-1-78374-811-2`.
- Rights: the publisher record and exact PDF identify CC BY 4.0. The extracted passages retain attribution and the license.
- Original source: Library of Congress copy at `https://tile.loc.gov/storage-services/master/gdc/gdcebookspublic/20/19/45/29/62/2019452962/2019452962.pdf`.
- Retrieved file: 19,329,370 bytes, 161 physical pages, SHA-256 `62f1a257e5235e7c0f649a6d6ae0c446b51c052007f11c9412b8e6c0f1a036ed`, matching the production edition report.

## Extraction and quality checks

- Existing PDF.js Reader text extraction plus the Library text-cleanup functions; no new extractor or dependency.
- 112 outline-derived content nodes and 146 page passages, covering 296,798 characters.
- All 146 retained passages are nonempty; zero replacement characters and zero exact duplicate page texts.
- Representative text and rendered pages were inspected: title page, an image-only word-cloud page, and a body page with an illustration, caption, and footnotes. Prose and page attribution were legible; image-only content remains available in the authoritative PDF but is not text-indexed.
- Physical pages 3, 4, 10, 12, 16, 32, 48, 62, 80, 96, 110, 124, 128, and 134 are omitted as blank, short-header, or image-only pages. Page 161 is omitted because its publisher-promotion text contains replacement characters.
- The builder's generated quality state remains `review-required`; this is not represented as comprehensive editorial review or OCR coverage. The staged importer manifest records partial extraction and preserves the omitted-page limitation.
- The authorized importer dry-run passed: one existing publication, one existing edition, 112 nodes, 146 passages, zero assets. It reports only that the original acquisition file is not in this checkout's artifact archive; its filename, hash, and provenance remain recorded.

## Import state

The content-only manifest is prepared at `scripts/library/source-configs/obp-0187-prose-fiction-content-index.json`. Production has not been changed. Once this branch is merged to `main`, the existing manually dispatched `Import Library to Supabase` workflow can validate and apply this manifest in `content` mode; the workflow repeats the import for idempotency and runs the hosted Library verification. No direct database write was performed.
