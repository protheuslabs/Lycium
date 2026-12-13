## Latest continuation checkpoint — 2026-12-11

The hosted Library now has **59 published publications**, **64 editions**, **77 assets**, and **126 source records**. This continuation published **29 additional publications** from previously acquired artifacts: **25 Open Textbook Library titles and 4 Internet Archive titles**. All 29 are federated to their authorized providers because browser CORS was not permitted; all have verified local acquisition fingerprints, exact page counts and structured rights provenance. No PDF binaries were uploaded. The batch represents 647,358,559 bytes and 15,218 pages of verified local acquisition evidence. One further Open Book Publishers textbook was acquired through an authorized Library of Congress copy and added with `pdfjs_full` delivery; its PDF.js page-1 rendering was confirmed on the hosted site. The expanded current-edition original-document inventory is 15 full-file PDF.js, 39 federated, and 3 legacy unclassified assets; 11 current-edition files have verified browser rendering.

## Continued acquisition run: Open Book Publishers / Library of Congress

Added **Conservation Biology in Sub-Saharan Africa, 2nd Edition** by John W. Wilson and Richard B. Primack (DOI `10.11647/OBP.0177`, PDF ISBN `978-1-78374-752-8`). The publisher's edition page identifies it as a textbook and states CC BY 4.0; the exact publisher record reports a 2019 publication and 694 printed pages. The publisher's nominal PDF endpoint returned HTTP 405 with an AWS WAF human-verification challenge, so it was not counted as an acquisition source. The Library of Congress hosts the exact edition's PDF under its digital collection; that alternate URL passed a bounded range probe and a deployed-origin full-file probe, then the complete PDF was acquired temporarily and validated.

| Acquired item | Acquired source | License evidence | Acquired file | Hosted delivery |
|---|---|---|---|---|
| Conservation Biology in Sub-Saharan Africa, 2nd Edition | Library of Congress digital copy of Open Book Publishers DOI 10.11647/OBP.0177 | Publisher edition record, CC BY 4.0 | 53,971,061 bytes; SHA-256 `32155e8af54f76714fde40670fe2a59ecac5bc8c3359e902fb4c4e1fed580ec4`; 697 PDF pages | `pdfjs_full`; page 1 visibly rendered in hosted PDF.js reader; 697 pages reported |

The 694-page publisher extent and 697 physical PDF pages are intentionally recorded separately. The PDF remains in temporary local acquisition storage only; no binary was uploaded to Supabase or the repository. The published record has structured license evidence, two source records (publisher edition and Library of Congress file), a stable current edition, exact file fingerprint, and verified reader provenance. See [the machine-readable acquisition record](acquisition-obp-2026-12-11.json).

Hosted reader verification also rendered *Statistical Inference for Everyone* (page 1 of 242) and *Learning Statistics with R* (page 15 of 796). Production asset provenance now records both as browser-rendered; the latter's previously false verification flag was corrected. The current-edition browser-rendered asset count is 10.

One title remains held: *An Introduction to Formal Logic* (OTL 54), because the acquired PDF states CC BY 4.0 while the OTL record states CC BY-SA. The versioned acquisition manifest records this conflict.

Newly published titles:
- Math in Society - Edition 2.5
- How to Think Like a Computer Scientist: Learning with Python
- Introduction to Basic Legal Citation
- Contract Doctrine, Theory & Practice Volume 3
- Français interactif
- Le Littéraire dans le quotidien
- Deep into Pharo
- Educational Psychology - Second Edition
- Torts: Cases and Contexts Volume 1
- Fundamentals of Electrical Engineering I
- World History: Cultures, States, and Societies to 1500
- Understanding Music: Past and Present
- Open Research
- Laboratory Manual for Introductory Geology
- Music Fundamentals 2: Rhythm and Meter
- Chemical Process Dynamics and Controls
- British Literature I Anthology: From the Middle Ages to Neoclassicism and the Eighteenth Century
- Yet Another Introductory Number Theory Textbook (Cryptology Emphasis Version)
- Blueprints: Creating, Describing, and Implementing Designs for Larger-scale Software Projects - version 2.5
- A Cool Brisk Walk Through Discrete Mathematics - version 2.2
- The Crystal Ball Instruction Manual - version 1.1 Volume One: Introduction to Data Science
- Foundations of Learning and Instructional Design Technology
- Marine Ecology Notes - 2nd Edition
- Introduction to College Research
- The Crystal Ball Instruction Manual Volume Two: Foundations For Data Science
- Light and Matter
- Sustainability: A Comprehensive Foundation
- Programming Fundamentals: A Modular Structured Approach using C++
- Fundamentals of Mathematics

---

# Library Acquisition Growth - 2026-12-11

## Historical status after the first 29-publication snapshot

At that historical checkpoint, the hosted Library contained 29 published publications, 34 editions, 47 assets, and 66 source records. Among current editions, 14 document assets used `pdfjs_full`, 10 used federated links, and 3 legacy documents had no delivery-mode classification. Nine assets had verified browser rendering. The original five-book and subsequent nine-book batches are retained below as chronological records.

## Initial five-book batch (historical checkpoint)

Five additional Open Textbook Library publications were imported and published to the hosted Library through the existing publication/edition/asset model. The public catalog now contains 10 publications (up from 5). No PDF binaries were uploaded; each source is preserved as a public, attributed original-document asset with its provider provenance and structured license evidence.

| Publication | License shown by OTL | Pages | Acquired PDF | Browser delivery | Reader check |
|---|---|---:|---:|---|---|
| Introduction to Statistical Thinking | CC BY (version not specified in OTL record) | 380 | 2,376,991 B | Full-file PDF.js | Rendered in hosted reader |
| Java, Java, Java: Object-Oriented Problem Solving | CC BY (version not specified in OTL record) | 856 | 5,885,059 B | Federated source link | Deployed code still attempted PDF.js and showed `Failed to fetch`; source-mode fix is in this change |
| Introduction to GNU Octave: A Brief Tutorial for Linear Algebra and Calculus | CC BY-SA (version not specified in OTL record) | 182 | 17,798,377 B | Federated source link | Same deployment gap |
| Producing Open Source Software: How to Run a Successful Free Software Project | CC BY-SA (version not specified in OTL record) | 233 | 1,171,593 B | Federated source link | Same deployment gap |
| Statistical Inference for Everyone | CC BY-SA (version not specified in OTL record) | 242 | 6,517,420 B | Full-file PDF.js | Rendered in hosted reader |

The OTL catalog records display the license family but do not state a version. The records intentionally preserve that uncertainty rather than inventing a CC license version. Rights clearance is based on the acquisition audit; provenance retains the exact OTL edition record used as evidence. Attribution is stored on each original-document asset.

## Delivery verification

Probes were made from the deployed Lycium origin and limited to reading at most 1 KiB before cancelling the response stream. This keeps verification from downloading whole PDFs.

- Statistical Thinking: `Range` probe returned a valid `206` PDF, but `Content-Range` was not CORS-exposed. A normal non-range `200` response returned valid PDF bytes with `Access-Control-Allow-Origin: *`. It is configured as `pdfjs_full`.
- Statistical Inference for Everyone: same successful full-file browser-origin behavior; the server labels the response `application/octet-stream`, but the PDF signature is valid. It is configured as `pdfjs_full`.
- Java, GNU Octave, and Producing OSS: valid partial PDF responses were observed, but the hosts did not expose the CORS headers needed by PDF.js. These are configured as federated links, not failed imports and not embedded-reader sources.
- Browser rendering was directly verified for the two full-file titles: the hosted reader rendered page 1 and reported the full 380-page and 242-page documents.
- The currently deployed frontend still used the older attempt-to-embed behavior for Java and displayed `Failed to fetch` with a direct-source link. The new federated handling is included in this change and must be deployed before those three books can be considered verified in the updated UX.

## Collection reconciliation

- Rights-cleared candidate set from the previous acquisition audit: 50 titles.
- Acquired local PDF corpus: 68 PDFs, approximately 1.1 GB; it is not a one-file-per-title set.
- Duplicate identified in that corpus: `otl/forallx.pdf` and `otl-batch/an-introduction-to-formal-logic-54.pdf`, both 638,146 bytes, 154 pages, SHA-256 `b3dc1d216c7e5f06865a604579c202d5fa793ff59d4bdf99daa75c96ae341355` (one publication, not two).
- This batch reconciles five local acquisitions to five exact OTL publication records and publishes their OTL IDs and version-specific source URLs. The batch manifest records each local filename, byte count, page count, and SHA-256, separately from the external delivery URL.
- Storage use did not increase for this batch. Existing managed storage remains at six objects / about 42.6 MB; current hosted Library totals are 10 publications, 15 editions, 28 assets, and 28 source records.

## Next acquisition work

## Continued acquisition run: OTL batch 3

Nine further publications from the verified 50-title corpus were reconciled to exact Open Textbook Library edition records and published through the existing publication/edition/asset tables. This reaches the 25-publication milestone. Records were staged as drafts, reconciled against local PDF fingerprints, then published; no PDF binary was uploaded to Supabase.

| Publication | Authors | Year | License | Pages | Bytes | Delivery |
|---|---|---:|---|---:|---:|---|
| History in the Making: A History of the People of the United States of America to 1877 - 1 | Catherine Locks; Sarah K. Mergel; Pamela Thomas Roseman; Tamara Spike | 2013 | CC BY-SA 3.0 | 863 | 19,732,231 | PDF.js full-file, CORS permitted |
| Writing the Nation: A Concise Introduction to American Literature 1865 to Present | Amy Berke; Robert Bleil; Jordan Cofer | 2015 | CC BY-SA 4.0 | 775 | 15,191,322 | PDF.js full-file, CORS permitted |
| Principles of Financial Accounting | Christine Jonick | 2017 | CC BY-SA 4.0 | 318 | 5,296,257 | Federated; CORS unavailable |
| Bad Ideas About Writing | Cheryl E. Ball; Drew M. Loewe | 2017 | CC BY 4.0 | 382 | 2,425,678 | Federated; CORS unavailable |
| Biotechnology Foundations - 2nd Edition | Jack O'Grady | 2013 | CC BY 4.0 | 625 | 19,949,772 | Federated; CORS unavailable |
| The Fundamentals of Healthcare Administration: Navigating Challenges and Coordinating Care | Whitney N. Hamilton; Dorothy J. Howell; Melissa Jordan | 2021 | CC BY-SA 4.0 | 344 | 16,217,707 | Federated; CORS unavailable |
| Overview of: Healthcare Compliance | Sarah Godwin Brinson; Lesley Clack; Larecia Money Gill; Laura Kim Gosa | 2021 | CC BY-SA 4.0 | 132 | 5,865,737 | Federated; CORS unavailable |
| Principles of Managerial Accounting | Christine Jonick | 2017 | CC BY-SA 4.0 | 126 | 3,817,028 | Federated; CORS unavailable |
| Public Policy: Origins, Practice, and Analysis | Kimberly Martin; Keith E. Lee Jr.; John Powell Hall | not stated | CC BY-SA 4.0 | 146 | 7,926,624 | Federated; CORS unavailable |

The manifest records an exact OTL edition page, PDF URL, license evidence, local file size, page count, SHA-256, and independent delivery probe for each title. Seven source hosts returned complete PDFs through HTTP but did not grant Lycium CORS access, so those entries remain federated; they are not marked as PDF.js-rendered. Two are configured for full-file PDF.js reading but await deployed-browser rendering verification. This batch represents 96,422,356 bytes of locally verified source files and zero new managed binary bytes.

At the batch-3 checkpoint, hosted totals were 25 publications, 30 editions, 43 assets, and 58 source records. Across those current editions there were 10 `pdfjs_full` original-document assets, 10 federated assets, and 3 older original-document assets with no delivery-mode metadata. Two publications had no current-edition original-document asset. Browser-rendered counts are tracked separately.

The 25-book milestone was a checkpoint, not the end of acquisition. Continue processing the remaining eligible records from the existing manifest. Prefer internally readable publications where browser access is verified; otherwise retain clean, attributed federation. Do not upload binaries without an approved storage decision.

## Continued acquisition run: OpenStax batch 4

Four additional official OpenStax PDFs were verified against their existing acquisition-record SHA-256 and byte counts, then published with publication, edition, source, and original-document asset records. Their official PDF endpoints passed bounded 1 KiB non-range GET probes (`200`, `application/pdf`, `Access-Control-Allow-Origin: *`, valid `%PDF-` signature), and bounded 1 KiB range probes (`206`, correct `Content-Range`, valid signature). `Content-Range` was not CORS-exposed, so records are configured for full-file PDF.js delivery; actual PDF.js rendering still requires the hosted UI check. No binary was added to Supabase.

| Publication | License | Pages | Bytes | SHA-256 prefix | Delivery |
|---|---|---:|---:|---|---|
| Precalculus | CC BY 4.0 | 1,156 | 86,247,471 | `f0a83745e1ea` | PDF.js full-file |
| Introduction to Business | CC BY 4.0 | 744 | 55,198,256 | `46e718b187ba` | PDF.js full-file |
| Microeconomics 2e | CC BY 4.0 | 581 | 33,969,709 | `009b4bb0e112` | PDF.js full-file |
| Macroeconomics 2e | CC BY 4.0 | 617 | 39,011,342 | `709ce86fdf57` | PDF.js full-file |

Each acquired local artifact matched its recorded size, SHA-256, and PDF signature. The four books add 214,426,778 bytes of verified acquisition evidence and zero managed binary bytes. The hosted count is now 29 publications, 34 editions, 47 assets, and 66 source records; current-edition document classifications are 14 PDF.js full-file, 10 federated, and 3 legacy unclassified. Nine documents have independently verified browser rendering so far.

The next OAPEN acquisition candidate with a remaining local artifact was not imported: its recorded session-bound bitstream URL timed out under bounded verification, so it needs a stable authorized URL before it can be safely published. Other OAPEN artifacts in the existing acquisition ledger were absent at their recorded local paths; those remain unimported rather than being recreated or guessed.

## Batch update: Open Book Publishers titles via Library of Congress

Two additional Open Book Publishers textbooks are live in the hosted Library. Both are exact-edition CC BY 4.0 PDFs acquired from the Library of Congress; neither binary was uploaded to managed storage. Each was checked through the hosted Lycium PDF.js reader and the first page rendered successfully.

| Publication | Edition pages (PDF / publisher extent) | Acquired bytes | SHA-256 | Delivery |
| --- | ---: | ---: | --- | --- |
| Prose Fiction — Ignasi Ribó (2019) | 161 / 158 | 19,329,370 | `62f1a257e5235e7c0f649a6d6ae0c446b51c052007f11c9412b8e6c0f1a036ed` | Library of Congress, `pdfjs_full`, browser-rendered |
| History of International Relations: A Non-European Perspective — Erik Ringmar (2019) | 218 / 216 | 28,279,108 | `7f8108b52874dfb07a5e3fd4f41a066e8e5324f9a8d71a5a073ca5364b7a7238` | Library of Congress, `pdfjs_full`, browser-rendered |

Publisher records: [Prose Fiction](https://www.openbookpublishers.com/books/10.11647/obp.0187) and [History of International Relations](https://www.openbookpublishers.com/books/10.11647/obp.0074). Current production inventory after this batch: 61 published publications, 66 editions, 79 assets, and 130 source records. Among published original-document assets: 17 `pdfjs_full`, 39 federated, and 3 with explicit browser-render verification.

### Ethics for A-Level

- Added and published as an Open Book Publishers edition after verifying the exact edition's CC BY 4.0 notice and the Library of Congress record.
- Authors: Mark Dimmock and Andrew Fisher. Publisher edition: 2017; digital PDF ISBN 978-1-78374-390-2; DOI 10.11647/OBP.0125.
- Acquired the complete 264-page PDF through the LOC's hosted copy: 3,348,390 bytes; SHA-256 be913546c61c6627bfb861e3039b0147af7fb3717f9b1bee8fd6c3b33d980d52.
- License permits redistribution, adaptation, and commercial use with attribution; record preserves the exact CC BY 4.0 evidence and attribution.
- Delivery is external HTTP through the LOC URL. Browser-Origin full-file retrieval returned HTTP 200 with PDF content; range requests returned 206 but Content-Range is not CORS-exposed, so the asset is classified pdfjs_full rather than range-aware.
- Verified page 1 visually in the hosted Lycium PDF.js reader: page count 264 and extracted cover text identify the authors, title, AQA Philosophy, and OCR Religious Studies. Browser rendering verification is recorded in the edition report and asset provenance. No PDF binary was uploaded to managed storage.
- Sources: [Open Book Publishers edition](https://www.openbookpublishers.com/books/10.11647/obp.0125), [Library of Congress record](https://www.loc.gov/item/2019452598/), [LOC PDF](https://tile.loc.gov/storage-services/master/gdc/gdcebookspublic/20/19/45/25/98/2019452598/2019452598.pdf), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

### Rejected candidate: Hydrology for Sustainability

- Screened as a high-value undergraduate textbook (Stephanie Kampf, Open Book Publishers, 2026; DOI 10.11647/OBP.0551; PDF ISBN 978-1-80511-999-9).
- Rejected before acquisition/import: the book-specific publisher record identifies the license as CC BY-NC 4.0, which does not meet this collection's commercial-redistribution requirement. The publisher's general site footer says CC BY 4.0 except where otherwise noted; the book-specific NC license takes precedence.
- No binary was acquired or uploaded, and no public Library record was created.
- Evidence: [publisher book record](https://www.openbookpublishers.com/books/10.11647/obp.0551), [CC BY-NC 4.0 terms](https://creativecommons.org/licenses/by-nc/4.0/).

## Follow-up acquisition/readability evidence (2026-12-11)

- Production inventory after this run: 63 published publications, 68 published editions, 81 published assets, including 21 managed assets. The newly added Plato's Republic edition is external; no managed binary was added.
- Hosted Lycium PDF.js rendering was confirmed for *Learning Statistics with R* (page 15 of 796), *Introduction to Game Theory: A Discovery Approach, 2nd Edition* (page 1 of 121), and the newly added *Plato's Republic: An Introduction* (page 1 of 351). Existing source/asset verification metadata reflects the first two checks.
- Acquired *Introduction to Philosophy: Logic* (Rebus Community, 2020; 103 pages; 1,163,668 bytes; SHA-256 `e28dd5b0e2c46a05972a62135d25c3019b4222e6819268a31673fb69f7077dea`). The publisher documents CC BY 4.0, except where otherwise noted. The publisher PDF endpoint honors a 1 KiB byte-range request but does not return `Access-Control-Allow-Origin`; the Ontario repository mirror returned the entire file despite a range request and also lacked CORS. It remains an unpublished local candidate rather than a broken catalog entry. Details are recorded in `acquisition-candidate-rebus-introduction-to-philosophy-logic-2026-12-11.json`.
- OpenStax University Physics Volume 1 was not imported: the current web edition's attribution page states CC BY-NC-SA and prohibits use in generative-AI offerings without prior permission, while an older indexed PDF carries different CC BY terms and its direct asset endpoint returned HTTP 403 in this acquisition probe. Treating the brand/title as having one blanket license would be unsafe; the exact edition and file must be resolved first.
