# Original publication artifact workflow

Original publication files are the Library's canonical reading sources. The
OpenStax Chemistry example is acquired from the eCampusOntario repository,
verified against its pinned SHA-256, and copied into the public Supabase
Storage bucket by the targeted `Import original textbook artifact` workflow.
The PDF is not checked into the application repository.

The workflow registers the publication and original-document asset without
requiring any reconstructed content, extracted figures, or search passages.
PDF bookmarks and one searchable passage per text-bearing page are optional
enrichment. If `pypdf` installation or extraction fails, the artifact-only
manifest remains valid and the original PDF still imports and opens. Re-running
the generic Library importer for the existing catalog is not part of this
workflow.

Run the workflow manually on `main` and enter `IMPORT-OPENSTAX`. It imports only
`openstax-chemistry-2015`. The separate `Verify deployed original Library
reader` workflow reads public records and tests the deployed Pages reader; it
does not ingest or mutate Library data.

The source record is [eCampusOntario Open Library](https://openlibrary-repo.ecampusontario.ca/jspui/handle/123456789/236),
which identifies the complete 2015 PDF as CC BY 4.0. The original book's
attribution is retained; OpenStax branding and marks remain outside that
license. The original PDF contains 1,393 physical pages and its existing PDF
bookmarks are retained as Library navigation metadata when extraction works.
