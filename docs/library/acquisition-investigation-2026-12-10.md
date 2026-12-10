# Educational publication acquisition investigation

Date: 2026-12-10  
Scope: prove lawful acquisition options and fingerprint actual PDFs, without adding delivery, proxy, cache, reader, or storage infrastructure.

## Result at a glance

- Complete PDFs acquired and validated locally: **11**, against the 100-publication experiment target.
- Total acquired bytes: **311,303,143 bytes** (about 296.8 MiB); pages: **5,344**.
- The acquired files remain in `/tmp/lycium-library-acquisition-2026-12-10`; no PDF binaries were added to the repository or uploaded.
- Exact embedded/bitstream license evidence supports commercial redistribution for **9** acquired publications under CC BY 4.0, subject to attribution, notices, and third-party-content review. One OpenStax title is CC BY-NC-SA 4.0 and is **not cleared for commercial redistribution**.
- Browser delivery, CORS, and range support were not evaluated here. They are independent from authorized acquisition and licensing.
- Machine-readable per-title evidence and failed-candidate notes are in [acquisition-manifest-2026-12-10.json](acquisition-manifest-2026-12-10.json).

This is a successful proof that two distinct providers yielded usable, full PDFs, but **not** evidence that Lycium can already acquire 100 books reliably. OAPEN rate-limited the attempted batch, so the run was stopped instead of retrying aggressively.

## Provider results

| Provider | Attempted | Acquired | Observed result | Notes |
| --- | ---: | ---: | ---: | --- |
| OAPEN | 27 | 5 | 5/27 (18.5%) | Five PDFs validated. Twenty-two attempts failed in this stopped batch: one 503, approximately twenty 429s, and one 500. The request cadence was too aggressive for this host; do not interpret this as OAPEN's normal availability. |
| OpenStax | 5 | 5 | 5/5 | Five official-host PDFs validated with a deliberately selected small sample and 3-second spacing. Four sampled editions state CC BY 4.0; *Psychology 2e* states CC BY-NC-SA 4.0. |
| Open Textbook Library / author-maintained source | 1 | 1 | 1/1 | Fifty catalog records screened; seven CC BY/CC BY-SA candidates surfaced. One author-hosted `forallx` PDF acquired. OTL labels it CC BY-SA, but the file front matter says CC BY 4.0; preserve and reconcile the discrepancy. |
| BCcampus | 3 endpoint probes | 0 | Not a title success rate | Official endpoints returned Cloudflare 403. No challenge bypass or alternate unauthorized route was attempted. |

Acquisition means the response was saved locally, had a PDF signature, and passed page-count/hash checks. It does not mean every page was visually reviewed, every embedded component was independently rights-audited, or that the PDF is browser-renderable cross-origin.

## Verified acquired set

OAPEN set: *The Pathway to Publishing* (health-science writing), *Handbook of Stemmatology* (literary/textual scholarship), *Introduction to Central Banking*, *Solving PDEs in Python*, and *The Models of Engaged Learning and Teaching*. All five carry CC BY 4.0 in the recorded OAPEN bitstream metadata. The *Handbook of Stemmatology* front-matter title-token match was weak and needs a manual edition/title identity review before distribution.

OpenStax set: *Precalculus*, *Introduction to Business*, *Psychology 2e*, *Microeconomics 2e*, and *Macroeconomics 2e*. The license statement was extracted from each acquired PDF, rather than inferred from the brand. Four are CC BY 4.0; *Psychology 2e* is CC BY-NC-SA 4.0. A web-indexed older copy at the mutable `Psychology2e_WEB.pdf` path shows a different license, so the local SHA-256-bound file statement controls this record pending publisher clarification. The economics PDFs identify a separately attributed adapted passage, which must remain properly credited and may warrant component-level review. OpenStax marks its name, logos, and other listed marks as outside the content license; do not treat the CC license as a trademark grant.

OTL-indexed author-hosted set: *forallx: An Introduction to Formal Logic*, P. D. Magnus, version 1.4 [171229], 154 pages. The exact PDF was fetched from the author-maintained domain listed in the OTL record, and its front matter names the title, version, author, and CC BY 4.0 terms. The OTL catalog label says Attribution-ShareAlike, which conflicts with the file's CC BY 4.0 grant. This artifact is fingerprinted, but the discrepancy should be resolved with the author/catalog record before treating the license as fully reconciled.

Subject coverage in this ten-title sample: mathematics/computational science, economics/finance, business, psychology, health-sciences writing, literary/textual scholarship, and higher-education pedagogy. This is useful breadth but not comprehensive degree coverage.

## Acquisition versus delivery

The acquisition experiment used provider-authorized public PDF endpoints. A host returning a full PDF can be an acquisition success even if its CORS headers prevent PDF.js from reading that response in the learner's browser. Conversely, a browser-readable PDF is not automatically legally redistributable. This manifest intentionally records browser delivery as untested and keeps licensing evidence separate.

No provider-specific range/CORS tests were run during this acquisition pass. No proxy, cache, reader behavior, or upload path was implemented.

## Candidate pools and scalable potential

### OAPEN

The official OAPEN metadata page offers daily-format feeds including CSV, JSON, KBART, ONIX, and MARCXML, OAI-PMH, and a selective export optimized for sets up to 500 titles. The feed metadata is CC0; that does **not** license the publications themselves. In the local feed snapshot, CSV and KBART differed: 45,456 CSV records marked as books versus 42,944 KBART book entries. The CSV contained 42,563 book records with direct PDF URLs and 27,988 English records. A keyword/subject/page-count screen found 6,682 English records with direct PDFs and CC BY 4.0 or CC BY-SA 4.0 labels; this is only a **candidate pool**, not a verified count of useful textbooks, clean editions, or redistributable works. Each title still needs exact record-to-file identity and embedded/license review. [OAPEN metadata and selective exports](https://oapen.org/librarians/metadata)

### Other collections

- **Open Textbook Library:** its API returned 2,055 records in this run (the public catalog/search snapshot can differ). Fifty records were screened; seven metadata entries were labeled Attribution or Attribution-ShareAlike. One author-hosted PDF acquired successfully, and another surfaced a stale PDF route. Catalog availability and metadata CC0 do not grant the textbook's rights; file and license checks remain per title. [Catalog](https://open.umn.edu/opentextbooks/) · [API docs](https://open.umn.edu/opentextbooks/api-docs/index.html) · [discovery records](https://open.umn.edu/opentextbooks/discovery)
- **OpenStax:** an unusually consistent official-PDF acquisition route worked for all five sampled books. Its current public catalog describes openly licensed college textbooks, but the exact acquired PDFs demonstrate that license terms can vary by title/edition; inspect the artifact. [Higher-ed catalog](https://openstax.org/higher-education) · [FAQ](https://openstax.org/faq)
- **BCcampus:** the collection says resources are CC-licensed or public domain and recommends linking or downloading/remixing according to title terms. The three automated probes in this run received 403 challenge responses, so the route needs a provider-approved API/export or manual acquisition approach. [Collection guidance](https://open.bccampus.ca/use-open-textbooks/use-an-open-textbook-in-a-class/)
- **DOAB:** useful discovery/metadata, but it is not a uniform file host; the actual publisher/OAPEN record and edition license control. OAPEN overlap should be deduplicated by DOI/ISBN/content hash.
- **AIM approved textbooks, Open Logic Project, FreeTechBooks, author-maintained repositories, university repositories, Wikimedia Commons, and Project Gutenberg:** plausible source families with different file and rights models. This run did not count any files from them as acquired. Gutenberg's public-domain works can contribute, but its formats and jurisdiction/edition checks make it a complementary path rather than a ready-made modern textbook dump.

The evidence supports scalable discovery: OAPEN alone surfaced thousands of apparently promising English CC BY/CC BY-SA PDF records, and OTL's API returned 2,055 records. It does **not** yet support a claim of thousands of ready-to-import books. A realistic next acquisition experiment should use OAPEN's provider-selected export or obtain an approved transfer cadence, then validate batches at that cadence; separately pilot OTL and BCcampus with official routes and per-record rights checks.

## Torrents and bulk archives

No officially authorized textbook torrent set was verified in this experiment. Do not substitute shadow-library torrents for authorization. Official OAPEN metadata exports, OTL catalog/API records, OpenStax title downloads, and publisher/collection download mechanisms are the evidenced starting points. Internet Archive or other bulk archives require item-level rights and provenance review; the existence of a torrent file alone is not authorization.

## Limitations and next evidence needed

1. The target of 100 was not achieved. OAPEN began returning 429s under the tested cadence; requests were stopped to respect the provider rather than retried.
2. Twenty-one OAPEN batch failures are represented as an aggregate failure group in the committed manifest because only an ephemeral progress log retained their individual titles. Preserve that temp log with the experiment artifacts if individual candidate recovery becomes necessary; no failed record should be mistaken for a rejected license.
3. OAPEN collection-level metadata and bitstream license fields need spot-checking against the actual PDF's title/edition and any third-party notices before redistribution.
4. OpenStax license snapshots vary. The four CC BY files in this sample include attribution requirements and exclusions; *Psychology 2e* is noncommercial and should not be used for a commercial distribution path without separate permission.
5. No authorized academic torrent collection was identified; the result is “none verified,” not proof none exists.
6. No learner-browser rendering test, CORS test, or range test is part of this report.

## Official references

- [OAPEN metadata feeds and selective export](https://oapen.org/librarians/metadata)
- [OAPEN publication upload requirements](https://oapen.org/article/upload-instructions)
- [Open Textbook Library API](https://open.umn.edu/opentextbooks/api-docs/index.html)
- [Open Textbook Library discovery formats](https://open.umn.edu/opentextbooks/discovery)
- [BCcampus collection usage/licensing guidance](https://open.bccampus.ca/use-open-textbooks/use-an-open-textbook-in-a-class/)
- [OpenStax title catalog](https://openstax.org/higher-education)
- [OpenStax FAQ](https://openstax.org/faq)
