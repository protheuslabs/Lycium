## Latest continuation checkpoint — 2026-12-11

The hosted Library now has **58 published publications**, **63 editions**, **76 assets**, and **124 source records**. This continuation published **29 additional publications** from previously acquired artifacts: **25 Open Textbook Library titles and 4 Internet Archive titles**. All 29 are federated to their authorized providers because browser CORS was not permitted; all have verified local acquisition fingerprints, exact page counts and structured rights provenance. No PDF binaries were uploaded. The batch represents 647,358,559 bytes and 15,218 pages of verified local acquisition evidence.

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
