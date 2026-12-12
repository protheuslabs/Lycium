# Lycium Library Gateway POC

Isolated local experiment for retrieving one explicitly approved book torrent and serving only its chosen PDF to the existing Library PDF.js reader. This is not a production service and is not part of the monorepo workspace.

## Safety boundary

- The process requires a fixed allowlisted `--book=<id>` from `approved-documents.json`; there is no route accepting a magnet, torrent file, URL, hash, or publication id from a client.
- The public gateway and status service bind only to `127.0.0.1`.
- The HTTP facade exposes one approved PDF endpoint, not the complete torrent file tree. It proxies the Range request to WebTorrent's built-in HTTP server, which implements byte ranges.
- Only the selected PDF is selected for download; other torrent files are deselected.
- One torrent per process, 24 maximum peer connections, upload throttling set to zero, configurable web seeds default off, four active PDF HTTP requests, capped outbound bytes, capped torrent bytes, 96 MiB temporary disk, and a 512 MiB RSS abort threshold.
- Temporary torrent storage is unique under the OS temp directory and removed on SIGINT/SIGTERM. Use Ctrl+C to stop.
- No publication database, production reader, managed storage, cloud endpoint, torrent search, proxy destination, or crawler is changed.

## Install and run

```sh
cd services/library-gateway
npm install
npm start -- --book=openstax-intro-stats
```

For the current local web app, the gateway accepts CORS from `http://localhost:5001`. Override only for local development with `LYCIUM_READER_ORIGIN`. Choose a different allowlisted book by restarting with its id. Use `LYCIUM_GATEWAY_WEBSEEDS=true` only for a separate web-seed comparison run; the default test is peer-only.

The startup JSON reports the HTTP PDF URL and status URL. The status endpoint reports the selected file, progress, peer count, per-wire peer/web-seed bytes, total verified bytes, elapsed time, delivered HTTP bytes, first HTTP response byte timing, temporary disk use, RSS, and limits.

Reader metadata can opt in without a database migration by using an edition source object with `deliveryMode: "torrent_gateway"` and exactly the returned loopback URL. `documentSourceResolver` rejects non-loopback hosts, alternate ports, arbitrary paths, and query strings. `LibraryPdfViewer` continues to consume a normal URL and makes its existing PDF.js range requests.

## Existing authorized torrent candidates

The allowlist contains five Internet Archive-generated `.torrent` URLs (not torrents created by this POC): four US-published pre-1931 books, public domain in the United States under the Copyright Office's term statement, and one OpenStax statistics title with CC BY 4.0 item metadata. The precise PDF title page, license/attribution text, and hash still need checking after acquisition. See the JSON for individual provenance and routes.

## Test

```sh
npm test
```

The deterministic test seeds a tiny local fixture torrent and confirms the existing WebTorrent HTTP server returns correct `206`, `Content-Range`, and bytes. It is separate from the existing Internet Archive peer retrieval experiment and must not be counted as evidence of external peer availability.

## Known POC limitations

- The gateway is intentionally one approved torrent per process; there is no public administration API.
- IPFS, general-purpose torrent discovery, arbitrary web-seeds, persistent cache, remote hosting, TLS, authentication, and multi-tenant operation are out of scope.
- Internet Archive may deliver via peers, HTTP web-seeds, or no available source. The run report must label these separately; a web-seed-only result is conventional HTTP delivery through a BitTorrent wrapper, not proof that peers improved acquisition.
- Loopback CORS is for a local proof only. Production hosting would require a narrowly scoped authenticated service, license/provenance review, storage/egress/abuse controls, and explicit legal/security approval.
