# Acquisition processing run — 2026-12-12

## Result

The new queue processor automatically evaluated 548 queued candidate records across the existing OTL and OAPEN queues. A repeated run processed 0 additional candidates, confirming queue checkpoint idempotency. The run did not produce any eligible imports.

The consolidated 548-candidate processing pass completed in approximately 23 seconds; it honors provider cooldowns rather than waiting inside the process for the full retry interval.

- 472 candidates were held for exact-edition/document rights evidence or an OTL landing-page resolution.
- 27 candidates had no direct PDF URL in their normalized record and remain in document-resolution review.
- 49 exact-license OAPEN candidates were retry-blocked by provider delivery timeouts/HTTP 429 behavior. A representative OAPEN response returned `Retry-After: 30`; no PDF body was mistaken for a successful delivery.
- Eligible manifest count: 0.
- New managed storage used: 0 bytes; no upload or production import was attempted.
- Production published count therefore remains the prior observed 63; reader behavior for new imports could not be tested without an eligible publication.

The OAPEN adapter returned 267 book records from three complete OAI pages. The safe-harvest wrapper now raises candidate caps to page boundaries and restarts a failed saved-token request as a fresh bounded harvest, relying on stable provider IDs for deduplication. The queue processor independently resumes candidate work and never assumes the OAI continuation token is a durable cursor.

## Evidence and safeguards

- Only the selected PDF's exact CC BY 4.0 or CC BY-SA 4.0 rights URI can pass automated rights review.
- A selected PDF must return a PDF signature and a valid byte-exact `Content-Range` for range delivery; CORS exposure is checked. An un-ranged 200 response is separately tested before full-file browser delivery is classified.
- The OAPEN endpoint was throttled, so unavailable records were scheduled for retry rather than discarded or falsely promoted.
- Title similarity alone is a review signal, not a duplicate decision.
- The 25 MiB managed budget and separate 25 MiB transient fingerprint budget were not consumed because no candidate reached the required delivery stage.

## Verification

- Acquisition processor, queue, and OAPEN provider regression tests: 25 passed.
- Python syntax compilation: passed.
- New Library processor modules remain under 500 lines.
- Repository LOC guard still reports four unrelated existing utilities above the limit: Notebook Studio (893), Code Playground (582), 3D model (526), and Speech Studio session hook (513). These are outside the Library work and need owner coordination.
- GitHub web-and-contracts CI remains blocked by the existing broad browser-test failures observed in Dot's repair PR; no tests were weakened and no deployment/import workflow was bypassed.

## Next blocker

The next acquisition pass should wait for OAPEN's advertised retry interval and retry a small sample before resuming the full queue. In parallel, resolve OTL rights/document URLs from authoritative edition pages. Do not import until at least one candidate has exact rights, a verified PDF fingerprint, an approved delivery mode, and a quota check against the live Library bucket.
