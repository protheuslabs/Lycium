# Library Gateway POC Results

Date: 2026-12-10

## Outcome

The local gateway successfully serves an approved PDF through WebTorrent's existing HTTP range server, and the installed PDF.js build can navigate and rasterize it. However, this investigation did **not** establish successful delivery from BitTorrent peers: five Internet Archive swarms were probed with web seeds disabled and none returned a peer during the observation windows. The successful document bytes came from Internet Archive HTTP web seeds, not BitTorrent peers. Peer-only acquisition remains unproven.

## Approved publication candidates

The fixed local allowlist contains five complete PDF records with corresponding Internet Archive `.torrent` descriptors. The descriptors were fetched successfully (HTTP 200); no complete PDF was downloaded for the four historical candidates during this test.

| Publication / edition | PDF bytes | Torrent info hash | Rights evidence |
| --- | ---: | --- | --- |
| OpenStax, *Introductory Statistics* (2013 edition) | 26,571,083 | `1eb0dbe24460baa73ddcadb84aeb4d1bf7806bfb` | CC BY 4.0 is stated by [OpenStax](https://openstax.org/books/introductory-statistics/pages/preface); retain attribution and review third-party notices. |
| Granville and Smith, *Elements of the Differential and Integral Calculus* (1904, Ginn & Co.) | 10,257,021 | `8281d605de013ca06fa7e932768ee28651366ff1` | Internet Archive metadata identifies a 1904 U.S. Ginn & Co. edition. U.S. Copyright Office says U.S.-published works before 1931 are public domain; verify the scanned title page and jurisdiction before distribution. |
| Higgins, *Simple Experiments in Physics* (1909, Ginn & Co.) | 1,910,122 | `c7b4fd85607c43f10ec45dcf008aa1a95e00d8e0` | Same U.S. pre-1931 public-domain basis; title-page imprint should be retained as edition evidence. |
| Osborne, *Differential and Integral Calculus, with Examples and Applications* (1906, D.C. Heath, Boston) | 7,333,583 | `d77719af648cd86435ae0aec0b425d3c97829b4b` | Same U.S. pre-1931 public-domain basis; title-page imprint should be retained as edition evidence. |
| March and Wolff, *Calculus* (1917, McGraw-Hill, New York) | 5,414,949 | `08f3c852d002c8d444674beaa6a7efeb6ede2188` | Same U.S. pre-1931 public-domain basis; title-page imprint should be retained as edition evidence. |

The historical works are U.S. public-domain candidates based on the publisher/date evidence in their [Internet Archive metadata](https://archive.org/metadata/elementsdiffere01smitgoog), [Higgins metadata](https://archive.org/metadata/simpleexperimen00higggoog), [Osborne metadata](https://archive.org/metadata/cu31924015990108), and [March/Wolff metadata](https://archive.org/metadata/calculus01wolfgoog). The applicable [U.S. Copyright Office guidance](https://www.copyright.gov/what-is-copyright/) says U.S.-published works before January 1, 1931 are in the public domain. This is a U.S.-only assessment, not a global clearance or legal opinion. Preserve the exact scanned title page and edition-level rights evidence before publishing.

Combined expected PDF size is 51,486,758 bytes (about 49.1 MiB). The torrent records and expected PDF names/sizes are in [`approved-documents.json`](./approved-documents.json). The matching descriptor pattern is `https://archive.org/download/{identifier}/{identifier}_archive.torrent`.

## Existing peer and web-seed results

### Peer-only

- OpenStax: 20-second peer-only probe, 0 peers and 0 downloaded bytes.
- Higgins: 45-second peer-only probe, 0 peers and 0 downloaded bytes.
- All five approved swarms: 30-second simultaneous peer-only probe after torrent metadata became available, 0 peers and 0 downloaded bytes per swarm.
- Peer-only gateway requests remained pending until the configured HTTP timeout. The service correctly did not silently use Archive HTTP while web seeds were disabled.

This is an availability result for this machine/network and observation interval, not proof that the swarms never have peers. It means this run acquired **zero bytes from existing BitTorrent peers**.

### Archive HTTP web seeds

With web seeds explicitly enabled, the OpenStax torrent advertised three `webSeed` connections. A direct WebTorrent probe recorded about 8.26 MB downloaded in 15 seconds, all over wires typed `webSeed`. In the gateway run, one status snapshot recorded 5,767,168 web-seed bytes, 0 peer bytes, 2,200,487 HTTP-reader bytes served, and 3 web-seed connections. These counters are kept distinct; `peerCount` excludes web seeds.

WebTorrent initially selects all files when metadata becomes ready. The POC clears that default selection at `ready`, then lets its built-in HTTP range server select requested pieces. In the measured reading session the PDF was 21% complete, not fully retrieved. Some piece overfetch is expected because requests operate on torrent pieces, not exact HTTP byte counts.

## Reader and HTTP measurements

### Gateway

- WebTorrent built-in HTTP range endpoint returned `206 Partial Content` and `Content-Range: bytes 0-65535/26571083` for a 65,536-byte request.
- After pieces were warm, a first-range request took 0.033 seconds total (0.032 seconds to first byte); a distant range at byte 25,000,000 took 0.030 seconds; repeating the first range took 0.010 seconds.
- The existing PDF.js 6.2.108 build opened the 913-page document, decoded page 1 and page 800, and served a repeat read from its cache. The browser-level Chromium harness rendered page 1 to a 306x396 canvas in 3.713 seconds with 121,176 nontransparent pixels.
- In the corresponding PDF.js session, the gateway had fetched 5,767,168 web-seed bytes and served 2,200,487 reader bytes, while the torrent file was at about 21% progress. This confirms that readable pages and distant navigation can occur before the whole publication is retrieved, through the web-seed path.
- A sampled gateway status reported 27,787,264 bytes in the temporary store by logical file size, 115,441,664 bytes RSS, and a 96 MiB configured temporary-store ceiling. Physical allocated disk blocks were not measured; the disk figure is a conservative logical-size measure.

### Conventional HTTP

- A direct request to the authorized OpenStax PDF URL followed Internet Archive's redirect and returned the same 65,536-byte range with a correct `Content-Range` and HTTP 206.
- That cold request took 7.47 seconds total and 7.40 seconds to first byte on this run. This is a single sample and should not be treated as a general latency benchmark.
- PDF.js opened the redirected direct URL in Node but rejected a later range response because the redirect host and range-response host differed (`Expected range response-origin ...`). Curl did not have that restriction. Browser rendering of this direct URL was not established; the loopback gateway did render in headless Chromium.

## Local test coverage

`npm test` in this service passed two deterministic tests against a locally seeded PDF: a correct HTTP byte-range response and a full-file response. The test uses WebTorrent's existing HTTP range server. The Lycium resolver test passed all six cases, including opt-in routing to a loopback gateway and rejection of non-loopback or wrong-port endpoints.

The gateway ran only on loopback. No PDF binary was added to the repository or uploaded to Supabase. Runtime torrent files are stored in an OS temporary directory and removed on graceful shutdown.

## Limitations and risks

- No successful peer-delivered book bytes were observed. Internet Archive's HTTP web seeds account for every measured document byte in the successful run.
- The proof of value is currently reliable HTTP range serving through a local adapter, not peer availability. If the aim is faster or more resilient acquisition than HTTPS, the current evidence does not support deploying this design yet.
- The torrent's advertised Archive web-seed URLs can differ from the current direct-download URL and may be invalid or stale. Keep them separately reported rather than treating them as peer sources.
- The public-domain assessment is U.S.-only and based on catalog metadata. Confirm edition title pages and any added editorial matter before redistribution outside that scope.
- The dependency install reported four high-severity advisories; the package registry audit endpoint could not be reached in this environment, so the advisories were not resolved or independently reviewed. Do not deploy this experimental dependency set without a current audit.
- Actual pixel rendering was tested with Chromium using the installed PDF.js bundle, but not by changing or deploying the Lycium production Library UI. The UI integration is an explicit opt-in `torrent_gateway` document metadata mode, restricted to `127.0.0.1` / `localhost` port 8765.
- Concurrent load, sustained peer transfer, malicious peer behavior, cross-platform process cleanup, and production hosting have not been validated.

## Production hosting requirements (not implemented)

- A stable, authorized content catalog and rights review for every exact edition; never accept arbitrary magnet links, torrent files, or URLs from readers.
- A host with sufficient persistent disk, memory, bandwidth, egress controls, monitoring, and lifecycle cleanup; verify actual filesystem allocation separately from logical sparse-file size.
- Explicit policy for peer upload and user privacy, abuse reports, blocklists, takedown requests, attribution, and jurisdiction-specific rights.
- A verified peer-availability strategy, observable peer/web-seed separation, and bounded retry/timeout policies under real hosting networks.
- Browser-origin allowlisting, TLS at the public edge, range/CORS regression tests, request limits, and integration tests against the deployed Library PDF.js viewer.
- Security maintenance and an audited dependency lock before any hosted experiment. Do not expose the local POC's loopback endpoints publicly.

## Sources

- [WebTorrent API: `client.createServer()` and HTTP range serving](https://github.com/webtorrent/webtorrent/blob/master/docs/api.md)
- [OpenStax Introductory Statistics license](https://openstax.org/books/introductory-statistics/pages/preface)
- [U.S. Copyright Office: What Is Copyright?](https://www.copyright.gov/what-is-copyright/)
