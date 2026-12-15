# Library acquisition processor

The acquisition queue supports evidence-backed processing through:

```sh
python3 scripts/library/acquisition_queue.py process \
  --queue scripts/library/queues/oapen-300-first-pages-2026-12-12.json \
  --manifest docs/library/eligible-imports-oapen-2026-12-12.json \
  --report docs/library/processing-report-oapen-2026-12-12.json \
  --limit 100
```

The command resumes from queue state and checkpoints each candidate. `--limit` bounds the number processed in a pass; it does not truncate the source batch or discard the remainder. Re-run the command after a retry time or provider cooldown to resume.

## Promotion evidence

- Rights are auto-cleared only when the selected original document has an exact recognized CC BY 4.0 or CC BY-SA 4.0 URI and the candidate-level URI matches it. Other license labels stay in manual review.
- Document resolution requires provider metadata to identify a direct PDF URL. Landing pages are not treated as documents.
- Delivery checks request a bounded initial range, validate the returned PDF signature and exact `Content-Range`, and require CORS exposure of `Content-Range` for browser range delivery. A separate un-ranged request is used before classifying full-file browser delivery.
- A provider-advertised checksum is retained as provenance. Full-file SHA-256 and checksum comparison are computed only when a managed copy is needed, or when explicitly enabled, within `--fingerprint-budget-bytes`.
- Managed candidates require a verified local full-file response and consume the per-pass `--managed-budget-bytes` cap. This cap is not a service-plan upgrade and does not authorize exceeding remaining production quota.
- Duplicate state requires an exact identifier or canonical source URL. Title-only matches are possible duplicates and go to review. Legacy duplicate states without evidence are downgraded to review on processing.
- The manual `transition` command rejects attempts to set rights, delivery, duplicate, eligibility, import, or reader-verification states. Only the processor may create these evidence-backed states.

Provider requests are bounded and throttled. HTTP 429 `Retry-After` values are persisted as retry deadlines; a provider-wide cooldown prevents further requests to that host during the active process. Network errors use capped exponential retries. Permanent metadata, rights, and document-format failures remain review items instead of being repeatedly retried.

## OAPEN continuation

OAPEN continuation tokens are short-lived. Use the safe wrapper to complete OAI pages and handle token expiry:

```sh
python3 scripts/library/harvest_oapen_safe.py \
  --out scripts/library/candidate-batches/oapen-next-window.json \
  --candidate-target 96 --pages 2
```

The requested candidate target is soft: because OAI pages contain up to 100 records, the wrapper expands the cap to a complete-page boundary. A supplied expired token triggers a fresh bounded harvest; stable OAPEN provider IDs let queue seeding deduplicate records. Persist the normalized batch and queue, then resume acquisition processing from that queue rather than relying on a stale token as a durable cursor.

## Import boundary

The generated eligible manifest is a reviewable acquisition output, not authorization to publish. Production import remains subject to the existing importer, storage quota check, deployment workflow, and publication validation gates. This processor does not upload documents or access production credentials.
