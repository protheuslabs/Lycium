import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import WebTorrent from "webtorrent";

function minimalPdf() {
  const chunks = [Buffer.from("%PDF-1.4\n")];
  const offsets = [0];
  const addObject = (number, body) => {
    offsets[number] = Buffer.concat(chunks).length;
    chunks.push(Buffer.from(`${number} 0 obj\n${body}\nendobj\n`));
  };
  addObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
  addObject(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  addObject(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>");
  addObject(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const content = "BT /F1 20 Tf 60 700 Td (Local torrent range test) Tj ET";
  addObject(5, `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);
  const xrefOffset = Buffer.concat(chunks).length;
  chunks.push(Buffer.from(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`));
  return Buffer.concat(chunks);
}

let tempDir;
let client;
let torrentServer;
let serverPort;
let expected;
let fileUrl;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "lycium-gateway-range-test-"));
  const fixturePath = path.join(tempDir, "fixture.pdf");
  expected = minimalPdf();
  await writeFile(fixturePath, expected);
  client = new WebTorrent({ path: tempDir, dht: false, lsd: false, natUpnp: false, natPmp: false, uploadLimit: 0 });
  torrentServer = client.createServer({ origin: "*", hostname: "127.0.0.1", pathname: "/torrent" });
  await new Promise((resolve, reject) => torrentServer.listen(0, "127.0.0.1", resolve).once("error", reject));
  serverPort = torrentServer.server.address().port;
  const torrent = await new Promise((resolve, reject) => {
    const seeded = client.seed(fixturePath, resolve);
    seeded.once("error", reject);
  });
  fileUrl = `http://127.0.0.1:${serverPort}${torrent.files[0].streamURL}`;
});

after(async () => {
  if (torrentServer?.server?.listening) await new Promise(resolve => torrentServer.server.close(() => resolve()));
  if (client) await new Promise(resolve => client.destroy(() => resolve()));
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

test("WebTorrent's existing HTTP server returns correct PDF byte ranges", async () => {
  const response = await fetch(fileUrl, { headers: { Range: "bytes=0-63" } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("accept-ranges"), "bytes");
  assert.equal(response.headers.get("content-range"), `bytes 0-63/${expected.length}`);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected.subarray(0, 64));
});

test("WebTorrent's existing HTTP server returns the complete local test PDF", async () => {
  const response = await fetch(fileUrl);
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
});
