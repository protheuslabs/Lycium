import { createServer as createHttpServer, request as httpRequest } from "node:http";
import { readFile, mkdtemp, rm, readdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebTorrent from "webtorrent";

const here = path.dirname(fileURLToPath(import.meta.url));
const allowlist = JSON.parse(await readFile(path.join(here, "../approved-documents.json"), "utf8"));
const bookId = process.env.LYCIUM_GATEWAY_DOCUMENT ?? process.argv.find(value => value.startsWith("--book="))?.slice(7);
const document = allowlist.documents.find(item => item.id === bookId);
if (!document) throw new Error("Choose one allowlisted document with LYCIUM_GATEWAY_DOCUMENT or --book=<id>.");

const gatewayHost = "127.0.0.1";
const gatewayPort = Number(process.env.LYCIUM_GATEWAY_PORT ?? 8765);
const statusPort = Number(process.env.LYCIUM_GATEWAY_STATUS_PORT ?? 8766);
const readerOrigin = process.env.LYCIUM_READER_ORIGIN ?? "http://localhost:5001";
const maxActiveRequests = 4;
const maxServedBytes = Math.min(128 * 1024 * 1024, Math.max(16 * 1024 * 1024, document.expectedFileBytes * 4));
const maxTorrentBytes = Math.min(96 * 1024 * 1024, Math.max(16 * 1024 * 1024, document.expectedFileBytes * 2));
const maxDiskBytes = 96 * 1024 * 1024;
const maxRssBytes = 512 * 1024 * 1024;
const requestTimeoutMs = 60_000;
const webSeedsEnabled = process.env.LYCIUM_GATEWAY_WEBSEEDS === "true";
const runtimeDir = await mkdtemp(path.join(tmpdir(), `lycium-library-gateway-${process.pid}-`));
const torrentStoreDir = path.join(runtimeDir, "store");

const state = {
  status: "starting",
  startedAt: new Date().toISOString(),
  documentId: document.id,
  title: document.title,
  infoHash: null,
  selectedFile: null,
  fileBytes: 0,
  fileProgress: 0,
  peerCount: 0,
  webSeedCount: 0,
  peerBytes: 0,
  webSeedBytes: 0,
  otherWireBytes: 0,
  torrentVerifiedBytes: 0,
  uploadedBytes: 0,
  httpBytesServed: 0,
  maxHttpBytes: maxServedBytes,
  firstHttpByteMs: null,
  activeRequests: 0,
  maxActiveRequests,
  diskBytes: 0,
  maxDiskBytes,
  rssBytes: process.memoryUsage().rss,
  maxRssBytes,
  webSeedsEnabled,
  lastError: null,
  warnings: [],
};

let webtorrentServer;
let torrent;
let selectedFile;
let firstPeerAt = null;
let torrentStartAt = Date.now();
let reservedHttpBytes = 0;
let closing = false;
let closePromise;

function addCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", readerOrigin);
  response.setHeader("Vary", "Origin");
  response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Range, If-Range, If-None-Match, If-Modified-Since");
  response.setHeader("Access-Control-Expose-Headers", "Accept-Ranges, Content-Length, Content-Range, ETag, Last-Modified");
}

function json(response, statusCode, payload) {
  addCorsHeaders(response);
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(payload));
}

async function directoryBytes(directory) {
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true }).catch(() => [])) {
    const child = path.join(directory, entry.name);
    if (entry.isDirectory()) total += await directoryBytes(child);
    else total += (await stat(child).catch(() => ({ size: 0 }))).size;
  }
  return total;
}

const peerWireTypes = new Set(["tcpIncoming", "tcpOutgoing", "utpIncoming", "utpOutgoing", "webrtc"]);
function transportCounts() {
  const wires = torrent?.wires ?? [];
  return {
    peerCount: wires.filter(wire => peerWireTypes.has(wire.type)).length,
    webSeedCount: wires.filter(wire => wire.type === "webSeed").length,
  };
}

function publicStatus() {
  if (torrent) {
    Object.assign(state, transportCounts());
    state.torrentVerifiedBytes = torrent.downloaded ?? 0;
    state.fileProgress = selectedFile?.progress ?? 0;
    state.uploadedBytes = torrent.uploaded ?? state.uploadedBytes;
    if (state.peerCount > 0 && !firstPeerAt) firstPeerAt = Date.now();
    if (state.status === "waiting_for_peers" && (state.peerCount > 0 || state.webSeedCount > 0)) state.status = "ready";
  }
  state.rssBytes = process.memoryUsage().rss;
  return {
    ...state,
    peerAvailability: state.peerCount > 0 ? "connected" : Date.now() - torrentStartAt > requestTimeoutMs ? "none_after_timeout_window" : "searching",
    webSeedAvailability: !webSeedsEnabled ? "disabled" : state.webSeedCount > 0 ? "connected" : "searching",
    elapsedMs: Date.now() - torrentStartAt,
    readerUrl: selectedFile?.streamURL ? `http://${gatewayHost}:${gatewayPort}/v1/documents/${document.id}.pdf` : null,
    rights: document.authorization,
  };
}

function fail(status, message) {
  state.status = status;
  state.lastError = message;
}

async function cleanShutdown(reason = "shutdown") {
  if (closePromise) return closePromise;
  closing = true;
  state.status = reason;
  closePromise = (async () => {
    await Promise.all([
      new Promise(resolve => gateway.close(() => resolve())),
      new Promise(resolve => statusServer.close(() => resolve())),
    ]).catch(() => {});
    if (webtorrentServer?.server?.listening) await new Promise(resolve => webtorrentServer.server.close(() => resolve()));
    await new Promise(resolve => client.destroy(() => resolve()));
    await rm(runtimeDir, { recursive: true, force: true });
  })();
  return closePromise;
}

function proxyPdf(request, response) {
  if (!selectedFile?.streamURL || !["ready", "waiting_for_peers"].includes(state.status)) {
    json(response, 503, publicStatus());
    return;
  }
  if (state.activeRequests >= maxActiveRequests) {
    response.writeHead(429, { "Retry-After": "2", "Content-Length": "0" });
    response.end();
    return;
  }

  state.activeRequests += 1;
  const headers = {};
  for (const name of ["range", "if-range", "if-none-match", "if-modified-since", "accept"]) {
    if (request.headers[name]) headers[name] = request.headers[name];
  }
  const upstream = httpRequest({ hostname: gatewayHost, port: webtorrentServer.server.address().port, path: selectedFile.streamURL, method: request.method, headers });
  const release = () => { state.activeRequests = Math.max(0, state.activeRequests - 1); };
  let reserved = 0;
  let responseStarted = false;
  let requestBytes = 0;

  const timer = setTimeout(() => upstream.destroy(new Error("Torrent source request timed out.")), requestTimeoutMs);
  request.once("aborted", () => upstream.destroy());
  response.once("close", () => { clearTimeout(timer); release(); if (!upstream.destroyed) upstream.destroy(); });
  upstream.once("error", error => {
    clearTimeout(timer);
    if (response.headersSent) { response.destroy(error); return; }
    release();
    json(response, 504, { error: "Torrent peer or web seed did not deliver the requested range before timeout.", detail: error.message, status: publicStatus() });
  });
  upstream.once("response", incoming => {
    const contentLength = Number(incoming.headers["content-length"] ?? 0);
    reserved = Number.isFinite(contentLength) ? contentLength : 0;
    if (state.httpBytesServed + reservedHttpBytes + reserved > maxServedBytes) {
      clearTimeout(timer);
      incoming.destroy();
      upstream.destroy();
      release();
      json(response, 413, { error: "Local gateway transfer cap reached.", capBytes: maxServedBytes });
      return;
    }
    reservedHttpBytes += reserved;
    const responseHeaders = {};
    for (const name of ["accept-ranges", "content-length", "content-range", "content-type", "etag", "last-modified"]) {
      if (incoming.headers[name] !== undefined) responseHeaders[name] = incoming.headers[name];
    }
    addCorsHeaders(response);
    response.writeHead(incoming.statusCode ?? 502, responseHeaders);
    responseStarted = true;
    let firstByte = true;
    incoming.on("data", chunk => {
      if (firstByte) {
        firstByte = false;
        if (state.firstHttpByteMs === null) state.firstHttpByteMs = Date.now() - torrentStartAt;
      }
      requestBytes += chunk.length;
      state.httpBytesServed += chunk.length;
    });
    incoming.once("end", () => {
      clearTimeout(timer);
      reservedHttpBytes = Math.max(0, reservedHttpBytes - reserved);
      release();
    });
    incoming.once("close", () => {
      if (!incoming.complete) {
        clearTimeout(timer);
        reservedHttpBytes = Math.max(0, reservedHttpBytes - reserved);
        release();
      }
    });
    incoming.pipe(response);
  });
  upstream.end();
}

const gateway = createHttpServer((request, response) => {
  const pathname = new URL(request.url ?? "/", `http://${gatewayHost}`).pathname;
  if (request.headers.origin && request.headers.origin !== readerOrigin) {
    response.writeHead(403, { "Content-Length": "0" }); response.end(); return;
  }
  if (request.method === "OPTIONS") { addCorsHeaders(response); response.writeHead(204); response.end(); return; }
  if (request.method === "GET" && pathname === "/health") { json(response, 200, { ok: true, service: "library-gateway-poc", status: publicStatus().status }); return; }
  if ((request.method === "GET" || request.method === "HEAD") && pathname === `/v1/documents/${document.id}.pdf`) { proxyPdf(request, response); return; }
  response.writeHead(404, { "Content-Length": "0" }); response.end();
});

const statusServer = createHttpServer((request, response) => {
  const pathname = new URL(request.url ?? "/", `http://${gatewayHost}`).pathname;
  if (request.method === "GET" && pathname === "/v1/status") { json(response, state.lastError ? 503 : 200, publicStatus()); return; }
  response.writeHead(404, { "Content-Length": "0" }); response.end();
});

const client = new WebTorrent({
  path: torrentStoreDir,
  maxConns: 24,
  uploadLimit: 64 * 1024,
  webSeeds: webSeedsEnabled,
  dht: true,
  lsd: false,
  natUpnp: false,
  natPmp: false,
});
client.on("error", error => { state.warnings.push(error.message); });
const trackedTorrents = new WeakSet();
function trackTorrent(nextTorrent) {
  if (trackedTorrents.has(nextTorrent)) return;
  trackedTorrents.add(nextTorrent);
  nextTorrent.on("error", error => fail("torrent_error", error.message));
  nextTorrent.on("warning", error => state.warnings.push(error.message));
  nextTorrent.on("download", () => {
    state.torrentVerifiedBytes = nextTorrent.downloaded;
    if (nextTorrent.downloaded > maxTorrentBytes) {
      fail("torrent_transfer_limit", `Verified torrent data exceeded ${maxTorrentBytes} bytes.`);
      void cleanShutdown("torrent_transfer_limit");
    }
  });
  nextTorrent.on("upload", bytes => { state.uploadedBytes += bytes; });
  nextTorrent.on("wire", wire => {
    wire.on("download", bytes => {
      if (wire.type === "webSeed") state.webSeedBytes += bytes;
      else if (["tcpIncoming", "tcpOutgoing", "utpIncoming", "utpOutgoing", "webrtc"].includes(wire.type)) state.peerBytes += bytes;
      else state.otherWireBytes += bytes;
    });
  });
}
client.on("torrent", trackTorrent);

webtorrentServer = client.createServer({ origin: readerOrigin, hostname: gatewayHost, pathname: "/torrent" });
await Promise.all([
  new Promise((resolve, reject) => gateway.listen(gatewayPort, gatewayHost, resolve).once("error", reject)),
  new Promise((resolve, reject) => statusServer.listen(statusPort, gatewayHost, resolve).once("error", reject)),
  new Promise((resolve, reject) => webtorrentServer.listen(0, gatewayHost, resolve).once("error", reject)),
]);

state.status = "loading_torrent_metadata";
torrentStartAt = Date.now();
torrent = client.add(document.torrentUrl, { path: torrentStoreDir, maxWebConns: 2, webSeeds: webSeedsEnabled });
trackTorrent(torrent);
torrent.on("error", error => fail("torrent_error", error.message));
torrent.on("warning", error => state.warnings.push(error.message));
torrent.on("metadata", () => {
  try {
    for (const file of torrent.files) file.deselect();
    selectedFile = torrent.files.find(file => file.name === document.fileName || file.path === document.fileName);
    if (!selectedFile) throw new Error(`Approved PDF ${document.fileName} is missing from the torrent.`);
    if (selectedFile.length !== document.expectedFileBytes) throw new Error(`File size mismatch: expected ${document.expectedFileBytes}, torrent reports ${selectedFile.length}.`);
    state.selectedFile = selectedFile.path;
    state.fileBytes = selectedFile.length;
    state.infoHash = torrent.infoHash;
    state.status = "waiting_for_peers";
    torrentStartAt = Date.now();
  } catch (error) { fail("invalid_torrent_content", error.message); }
});
torrent.on("ready", () => {
  // WebTorrent initially selects every file. Clear that default after ready;
  // its HTTP range server selects only pieces needed by active reader requests.
  for (const file of torrent.files) file.deselect();
  if (selectedFile && state.status === "waiting_for_peers" && (transportCounts().peerCount > 0 || transportCounts().webSeedCount > 0)) state.status = "ready";
});

const resourceMonitor = setInterval(async () => {
  if (closing) return;
  state.diskBytes = await directoryBytes(runtimeDir);
  state.rssBytes = process.memoryUsage().rss;
  if (state.diskBytes > maxDiskBytes) { fail("disk_limit", `Temporary storage exceeded ${maxDiskBytes} bytes.`); void cleanShutdown("disk_limit"); }
  if (state.rssBytes > maxRssBytes) { fail("memory_limit", `RSS exceeded ${maxRssBytes} bytes.`); void cleanShutdown("memory_limit"); }
}, 2000);
resourceMonitor.unref();

console.log(JSON.stringify({
  service: "Lycium Library Gateway POC",
  selectedDocument: document.id,
  torrentUrl: document.torrentUrl,
  webSeedsEnabled,
  gatewayUrl: `http://${gatewayHost}:${gatewayPort}/v1/documents/${document.id}.pdf`,
  statusUrl: `http://${gatewayHost}:${statusPort}/v1/status`,
  loopbackOnly: true,
}));

process.once("SIGINT", () => { void cleanShutdown("stopped").finally(() => process.exit(0)); });
process.once("SIGTERM", () => { void cleanShutdown("stopped").finally(() => process.exit(0)); });
