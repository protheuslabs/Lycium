# Library catalog preview fixture

`apps/lycium-web/public/library-data/catalog-preview.json` is an offline, catalog-only snapshot for realistic local UI review when the developer environment has no Supabase client configuration.

The snapshot was exported from the production Library database on 2026-12-14. It contains 63 published publication records, their 63 published current editions, and only the two cover assets registered to those publications at export time. It contains no original documents, passage text, content nodes, annotations, or learner data. Edition import reports are intentionally marked `needs-review` with zero included content counts so the preview cannot imply that a book is locally readable or indexed.

Enable it for a local Next.js session with:

```sh
NEXT_PUBLIC_LYCIUM_LIBRARY_PREVIEW=true pnpm --filter @lycium/web exec next dev --webpack --hostname 0.0.0.0 --port 5027
```

The flag is opt-in and only changes the static repository manifest path. The default static manifest and Supabase source selection are unchanged. This snapshot is a visual/catalog test fixture, not a replacement for production data and not a source for publication imports. Refresh it from the current published records and registered cover assets when validating against a newer collection; do not add document URLs or extracted text to this fixture.
