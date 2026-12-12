# Library acquisition operations

The pipeline separates discovery, exact-edition rights review, file resolution, delivery verification, and import. Discovery is never equivalent to rights clearance or import eligibility.

## Bounded provider discovery

Open Textbook Library is currently exposed by a JavaScript adapter; inspect its options before running:

```sh
node scripts/library/providers/open_textbook_library.mjs --help
```

Fetch a bounded OAPEN tranche (the adapter applies 15 MB response caps, provider-identifying UA, a 45-second timeout, bounded retry/backoff, and one second between pages):

```sh
python3 scripts/library/providers/oapen.py \
  --out scripts/library/candidate-batches/oapen-500.json --limit 500 --max-pages 5
```

OAPEN continuation tokens worked when followed inside a single adapter run, but a token saved from a prior run later returned `noRecordsMatch`. Treat cross-run token continuation as best-effort, not durable. Prefer bounded multi-page runs. If a saved token is rejected, start a fresh bounded run and rely on queue reconciliation to avoid repeat work; retain the failed token and error in the run log.

The OAPEN adapter consumes the documented `xoai` OAI-PMH book set, not the very large full JSON export. It only records HTTPS original PDF/EPUB links; it does not download binaries.

Discover a bounded Project Gutenberg candidate tranche:

```sh
python3 scripts/library/providers/project_gutenberg.py \
  --out scripts/library/candidate-batches/project-gutenberg-200.json --limit 200
```

Gutenberg candidates contain catalog/RDF landing URLs only. They require per-title and territory-specific rights review; do not deep-link ebook files at scale or infer global public-domain status from the U.S. catalog.

## Persistent queue and reconciliation

Refresh the read-only production publication snapshot immediately before seeding. The queue matches provider IDs, ISBNs, DOI, catalog URL, and normalized title. It writes atomically, and repeated seeding of an existing batch is idempotent.

```sh
python3 scripts/library/acquisition_queue.py seed \
  --batch scripts/library/candidate-batches/otl-500-2026-12-11.json \
  --published /path/to/published-publication-snapshot.json \
  --queue scripts/library/queues/otl-500-2026-12-11.json

python3 scripts/library/acquisition_queue.py report \
  --queue scripts/library/queues/otl-500-2026-12-11.json
```

Record each transition with a reason and evidence URL; the queue cannot import or publish:

```sh
python3 scripts/library/acquisition_queue.py transition \
  --queue scripts/library/queues/otl-500-2026-12-11.json \
  --candidate '<stablePublicationId>' --status rights_verified \
  --reason 'Exact edition license permits intended redistribution' \
  --evidence 'https://publisher.example/license-page'
```

Before using the existing authorized Library importer, confirm exact edition identity, applicable rights, actual PDF/EPUB bytes, SHA-256, document validity, duplicate status against current production, and the intended browser or managed delivery path. Use importer dry-run first. A CORS failure may change the delivery choice, but does not erase redistribution rights. Do not weaken RLS or add storage outside the approved 25 MB incremental budget.

## Operational rules

- Store normalized metadata and decisions in versioned JSON; keep bulk PDF binaries out of Git.
- Keep discovery, licensing, download, browser rendering, and managed-hosting decisions independently recorded.
- Use each provider's terms and rate limits; do not add parallel requests unless authorized.
- Retry only transient transport errors. Preserve permanent rights, edition, HTTP, format, and duplicate failures with explicit categories.
- Reconcile once more immediately before import because production can change after queue creation.
- Report only actual imports as collection growth; candidate counts and projections are separate.
