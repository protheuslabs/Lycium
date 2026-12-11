import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { importExternalPublication } from "./import_external_catalog.mjs";
import { verifyExternalPdfUrl } from "./verify_external_pdf.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const config = JSON.parse(await readFile(path.join(root, "scripts/library/source-configs/hefferon-linear-algebra-4e-external.json"), "utf8"));

function pdfResponse({ status = 206, bytes = Uint8Array.from([37, 80, 68, 70, 45, 49, 46, 55]), contentRange = "bytes 0-7/100", cors = true, expose = "Content-Range, Content-Length", headers = {} } = {}) {
  const values = {
    "content-type": "application/pdf",
    "content-length": String(bytes.length),
    "content-range": contentRange,
    "accept-ranges": "bytes",
    "access-control-allow-origin": cors ? "*" : "null",
    "access-control-expose-headers": expose,
    ...headers,
  };
  return new Response(bytes, { status, headers: values });
}

async function verifyWith(fetchImpl, init = {}) {
  return verifyExternalPdfUrl("https://provider.example/book.pdf", {
    origin: "https://protheuslabs.github.io",
    requestedEnd: 7,
    timeoutMs: 100,
    ...init,
    fetchImpl,
  });
}

{
  const result = await verifyWith(async () => pdfResponse());
  // The verifier receives fetch through the injected global in the test below.
  assert.equal(result.classification, "external_range");
  assert.equal(result.rangeObserved, true);
  assert.equal(result.returnedBytes, 8);
}

{
  const result = await verifyWith(async () => pdfResponse({ status: 200, contentRange: "", headers: { "accept-ranges": "bytes" } }));
  assert.equal(result.classification, "external_full");
  assert.equal(result.rangeObserved, false);
}

{
  let sawRange = false;
  const result = await verifyWith(async (_url, init) => {
    sawRange = Boolean(init.headers.Range);
    return pdfResponse({ status: 200, contentRange: "", headers: { "accept-ranges": "none" } });
  }, { requestRange: false });
  assert.equal(sawRange, false);
  assert.equal(result.classification, "external_full");
  assert.equal(result.requestedRange, null);
}

{
  const result = await verifyWith(async () => pdfResponse({ contentRange: "bytes 1-8/100" }));
  assert.equal(result.classification, "incompatible");
}

{
  const client = { async upsert() {}, async verify() {}, async publish() {} };
  const result = await importExternalPublication(config, {
    client,
    verify: async () => ({ classification: "external_full", finalUrl: config.edition.externalUrl, status: 200, returnedBytes: 1024, rangeObserved: false, allowOrigin: "*", browserRenderingVerified: false }),
  });
  assert.equal(result.status, "imported");
}

{
  const result = await verifyWith(async () => pdfResponse({ cors: false }));
  assert.equal(result.classification, "external_link_only");
}

{
  const result = await verifyWith(async () => pdfResponse({ bytes: Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]) }));
  assert.equal(result.classification, "incompatible");
}

{
  let calls = 0;
  const result = await verifyWith(async (url) => {
    calls += 1;
    if (calls === 1) return new Response(null, { status: 302, headers: { Location: "http://127.0.0.1/private" } });
    return pdfResponse();
  });
  assert.equal(result.classification, "incompatible");
  assert.match(result.reason, /public HTTPS/);
}

{
  const result = await verifyWith(async () => { throw new DOMException("timed out", "AbortError"); });
  assert.equal(result.classification, "temporarily_unavailable");
}

{
  let upserts = 0;
  const rows = new Map();
  const client = {
    async upsert(table, row) {
      upserts += 1;
      if (upserts === 3) throw new Error("simulated database error");
      rows.set(`${table}:${row.id}`, row);
    },
    async verify(table, id) {
      if (!rows.has(`${table}:${id}`)) throw new Error("missing row");
    },
    async publish() { throw new Error("must not publish partial data"); },
  };
  const result = await importExternalPublication(config, {
    client,
    verify: async () => ({ classification: "external_range", finalUrl: config.edition.externalUrl, status: 206, requestedRange: "bytes=0-7", returnedBytes: 8, rangeObserved: true, acceptRangesAdvertised: true, contentRangeExposed: true, corsExposedResponseHeaders: ["content-range"], allowOrigin: "*", totalBytes: 123, browserRenderingVerified: false }),
  });
  assert.equal(result.status, "failed_recoverable_draft");
  assert.equal(result.completed.length, 2);
  assert.equal(rows.get(`source_records:library-source:publication:${config.publicationId}`).status, "draft");
  assert.equal(rows.get(`source_records:library-source:edition:${config.edition.id}`).status, "draft");
  const stagedPublication = rows.get(`library_publications:${config.publicationId}`);
  assert.ok(!stagedPublication || stagedPublication.status === "draft");
  assert.equal([...rows.keys()].some((key) => key.startsWith("library_assets:")), false);
}

{
  const received = [];
  const events = [];
  const client = {
    async upsert(table, row) { received.push({ table, row }); events.push(`upsert:${table}`); },
    async verify() {},
    async publish(publicationId, editionId, sourceRecordIds) { events.push(`publish:${publicationId}:${editionId}:${sourceRecordIds.length}`); },
  };
  const verify = async () => ({ classification: "external_range", finalUrl: config.edition.externalUrl, status: 206, requestedRange: "bytes=0-7", returnedBytes: 8, rangeObserved: true, acceptRangesAdvertised: true, contentRangeExposed: true, corsExposedResponseHeaders: ["content-range"], allowOrigin: "*", totalBytes: 123, browserRenderingVerified: false });
  const first = await importExternalPublication(config, { client, verify });
  const second = await importExternalPublication(config, { client, verify });
  assert.equal(first.status, "imported");
  assert.equal(second.status, "imported");
  assert.match(events[5], /^publish:/);
  assert.match(events[11], /^publish:/);
  const rowsOnce = received.slice(0, 5);
  const rowsTwice = received.slice(5, 10);
  assert.deepEqual(rowsTwice.map(({ table, row }) => [table, row.id]), rowsOnce.map(({ table, row }) => [table, row.id]));
  const publication = received.find(({ table }) => table === "library_publications").row;
  const sourceRows = received.filter(({ table }) => table === "source_records").map(({ row }) => row);
  const edition = received.find(({ table }) => table === "library_editions").row;
  const asset = received.find(({ table }) => table === "library_assets").row;
  assert.deepEqual(sourceRows.map(({ status }) => status), ["draft", "draft", "draft", "draft"]);
  assert.equal(typeof publication.license, "object");
  assert.equal(edition.page_count, null);
  assert.equal(asset.asset_kind, "original-document");
  assert.equal(asset.id, `original-document:${config.edition.id}`);
  assert.equal(asset.status, "draft");
}

{
  const federatedConfig = { ...config, edition: { ...config.edition, deliveryMode: "federated" } };
  const rows = [];
  const result = await importExternalPublication(federatedConfig, {
    client: { async upsert(table, row) { rows.push({ table, row }); }, async verify() {}, async publish() {} },
    verify: async (_url, options) => {
      assert.equal(options.requestRange, true);
      return { classification: "external_link_only", finalUrl: config.edition.externalUrl, status: 206, returnedBytes: 8, allowOrigin: "", browserRenderingVerified: false };
    },
  });
  assert.equal(result.status, "imported");
  assert.equal(rows.find(({ table }) => table === "library_assets").row.provenance.deliveryMode, "federated");
}

{
  const fullConfig = { ...config, edition: { ...config.edition } };
  delete fullConfig.edition.deliveryMode;
  const rows = [];
  let calls = 0;
  const result = await importExternalPublication(fullConfig, {
    client: { async upsert(table, row) { rows.push({ table, row }); }, async verify() {}, async publish() {} },
    verify: async (_url, options) => {
      calls += 1;
      if (options.requestRange) return { classification: "external_range", contentRangeExposed: false };
      return { classification: "external_full", finalUrl: config.edition.externalUrl, status: 200, returnedBytes: 1024, totalBytes: 1234, allowOrigin: "*", browserRenderingVerified: false };
    },
  });
  assert.equal(result.status, "imported");
  assert.equal(calls, 2);
  assert.equal(rows.find(({ table }) => table === "library_assets").row.provenance.deliveryMode, "pdfjs_full");
}

console.log("External catalog importer/verifier tests passed.");
