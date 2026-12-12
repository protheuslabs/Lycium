## Latest continuation checkpoint — 2026-12-11

The hosted Library now has **58 published publications**, **63 editions**, **76 assets**, and **124 source records**. This continuation published **29 additional publications** from previously acquired artifacts: **25 Open Textbook Library titles and 4 Internet Archive titles**. All 29 are federated to their authorized providers because browser CORS was not permitted; all have verified local acquisition fingerprints, exact page counts and structured rights provenance. No PDF binaries were uploaded. The batch represents 647,358,559 bytes and 15,218 pages of verified local acquisition evidence.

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

# Library acquisition: 50 verified textbooks

Date: 2026-12-10

## Result

- Acquired and rights-cleared **50 complete textbooks**: 46 from Open Textbook Library records and 4 from Internet Archive.
- The set totals **23,058 pages** and **811,229,184 bytes (811.2 MB; 773.6 MiB)**.
- For every publication the machine-readable manifest records bibliographic fields, the edition/source URL, license evidence, acquisition status, page count, size, SHA-256, and independent browser-delivery probes: [acquisition-verified-50-2026-12-10.json](acquisition-verified-50-2026-12-10.json).
- Download success: OTL 52/73 (71.2%); Internet Archive 4/4 (100%); combined 56/77 (72.7%).

## Rights and exclusions

The 50-book batch is limited to CC BY, CC BY-SA, and GNU FDL publications with redistribution-compatible terms. The exact license and evidence path are attached to each record. Two additional PDFs state CC BY-NC-SA 2.5 and are held pending a determination that Lycium's use satisfies the noncommercial condition. Three CALI casebooks include third-party excerpts whose permission scope for republication could not be confirmed. One further PDF has mixed component rights including CC BY-ND, so its edition-wide republication scope remains unresolved. Those six acquired PDFs are not counted in the verified 50.

Open Textbook Library describes its catalog books as complete portable textbooks and documents its accepted license criteria; OTL labels were not blindly trusted when an acquired PDF disclosed a different or more restrictive term. [OTL criteria](https://open.umn.edu/opentextbooks/uki/books), [OTL public API](https://open.umn.edu/opentextbooks/api-docs/index.html). The Internet Archive four were matched against official item metadata and file inventories; each record contains that metadata URL.

## Subject coverage

- Business: 1
- Business - Accounting: 1
- Business - Management: 1
- Computer Science: 7
- Computer Science - Artificial Intelligence: 1
- Computer Science - Cryptography: 1
- Computer Science - Programming Languages: 2
- Education: 1
- Education - Curriculum & Instruction: 1
- Education - Higher Education: 2
- Engineering & Technology - Electrical Engineering: 1
- Environmental Studies: 1
- Humanities - Arts: 2
- Humanities - History: 2
- Humanities - Languages: 2
- Humanities - Literature, Rhetoric, and Poetry: 3
- Humanities - Philosophy: 2
- Law: 1
- Law - Civil Law: 1
- Law - Contract Law: 1
- Mathematics: 2
- Mathematics - Algebra: 2
- Mathematics - Applied: 3
- Mathematics - Pure: 1
- Medicine - Public Health: 1
- Natural Sciences: 1
- Natural Sciences - Biology: 2
- Natural Sciences - Chemistry: 1
- Natural Sciences - Earth Sciences: 1
- Physics: 1
- Social Sciences - Political Science: 1

## Direct browser delivery

- 10/50 full-file GET probes returned an `Access-Control-Allow-Origin` value permitting `https://protheuslabs.github.io`. Each probe read at most 1 KB and closed the response; it does not prove a complete browser download or PDF.js render.
- 40/50 did not permit the Lycium origin for cross-origin PDF.js fetch. These books remain acquired and eligible for managed delivery; CORS was not used as an acquisition rejection rule.
- 0/50 passed the tested condition of a 206 range response with CORS-exposed `Content-Range`. PDF.js rendering was not tested.
- A 200 full-file header probe is distinct from top-level browser navigation, which was not tested.

## Import status

**The 50 are not yet imported into the hosted Library.** The existing importer requires a Supabase service credential unavailable in this runtime. No direct storage/database writes or bypasses were attempted and no privileged credential was requested through chat. The acquired PDFs are currently in the local temporary paths recorded in the manifest. The JSON is an evidence manifest, not an importer payload; use the existing authorized Library importer once its credential path is available.

## Failed attempts

All 21 failed OTL downloads, with the actual URL and reason, are retained in the JSON. The batch used a 120 MB per-file safety cap and provider-aware request pacing. The complete acquisition set was retained locally; only the 50 cleared items are included in the verified-publication list.
