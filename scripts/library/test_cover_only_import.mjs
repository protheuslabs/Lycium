import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const importer = path.join(root, "scripts/library/import_to_supabase.mjs");
const manifest = path.join(root, "scripts/library/source-configs/hefferon-cover-only.json");
const publicationId = "hefferon-linear-algebra-4e";
const editionId = "hefferon-linear-algebra-4e-pdf";
const coverId = "cover-hefferon-linear-algebra-4e-r1";

async function exercise({ isCurrent, manifestPath = manifest }) {
  const calls = [];
  let coverRow;
  let coverPointer = null;
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
    calls.push({ method: request.method, path: url.pathname, query: url.searchParams, body });
    response.setHeader("content-type", "application/json");

    if (request.method === "GET" && url.pathname === "/rest/v1/library_publications") {
      response.end(JSON.stringify(url.searchParams.get("select")?.includes("cover_asset_id")
        ? [{ id: publicationId, cover_asset_id: coverPointer }]
        : [{ id: publicationId, status: "published" }]));
    } else if (request.method === "GET" && url.pathname === "/rest/v1/library_editions") {
      response.end(JSON.stringify([{ id: editionId, status: "published", is_current: isCurrent }]));
    } else if (request.method === "POST" && url.pathname === "/rest/v1/library_assets") {
      coverRow = body[0];
      response.statusCode = 204;
      response.end();
    } else if (request.method === "PATCH" && url.pathname === "/rest/v1/library_publications") {
      coverPointer = body.cover_asset_id;
      response.statusCode = 204;
      response.end();
    } else if (request.method === "GET" && url.pathname === "/rest/v1/library_assets") {
      response.end(JSON.stringify(coverRow ? [{
        id: coverRow.id,
        edition_id: coverRow.edition_id,
        asset_kind: coverRow.asset_kind,
        external_url: coverRow.external_url,
        content_sha256: coverRow.content_sha256,
        access_level: coverRow.access_level,
        storage_bucket: coverRow.storage_bucket,
        storage_path: coverRow.storage_path,
      }] : []));
    } else {
      response.statusCode = 404;
      response.end(JSON.stringify({ error: `Unexpected request ${request.method} ${request.url}` }));
    }
  });

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [
      importer,
      "--manifest", manifestPath,
      "--data-root", root,
      "--publication", publicationId,
      "--covers-only",
      "--apply",
    ], {
      cwd: root,
      env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${address.port}`, SUPABASE_SECRET_KEY: "test-only-key" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", chunk => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", code => resolve({ code, stdout, stderr }));
  });
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return { ...result, calls, coverRow, coverPointer };
}

const success = await exercise({ isCurrent: true });
assert.equal(success.code, 0, success.stderr || success.stdout);
assert.equal(success.coverRow?.id, coverId);
assert.equal(success.coverRow?.asset_kind, "cover");
assert.equal(success.coverRow?.access_level, "public");
assert.equal(success.coverRow?.storage_bucket, null);
assert.equal(success.coverRow?.storage_path, null);
assert.match(success.coverRow?.external_url ?? "", /^https:\/\/raw\.githubusercontent\.com\/protheuslabs\/Lycium\/[0-9a-f]{40}\/apps\/lycium-web\/public\/library-covers\//i);
assert.equal(success.coverPointer, coverId);
assert.deepEqual(success.calls.filter(call => call.method === "POST").map(call => call.path), ["/rest/v1/library_assets"]);
assert.deepEqual(success.calls.filter(call => call.method === "PATCH").map(call => call.path), ["/rest/v1/library_publications"]);
assert.ok(success.calls.every(call => !call.path.startsWith("/storage/")));

const staleEdition = await exercise({ isCurrent: false });
assert.notEqual(staleEdition.code, 0, "A stale, non-current edition must block the cover write.");
assert.match(staleEdition.stderr, /published current edition/);
assert.equal(staleEdition.calls.some(call => call.method === "POST" || call.method === "PATCH"), false);

const tempDir = await mkdtemp(path.join(os.tmpdir(), "lycium-cover-evidence-"));
try {
  const weakEvidenceManifest = JSON.parse(await readFile(manifest, "utf8"));
  weakEvidenceManifest.editions[0].assets[0].license.evidenceScope = "publication";
  const weakManifestPath = path.join(tempDir, "weak-cover-evidence.json");
  await writeFile(weakManifestPath, JSON.stringify(weakEvidenceManifest));
  const weakEvidence = await exercise({ isCurrent: true, manifestPath: weakManifestPath });
  assert.notEqual(weakEvidence.code, 0, "Publication-level rights evidence must not authorize a cover asset.");
  assert.match(weakEvidence.stderr, /cover rights evidence scope must be cover-image/);
  assert.equal(weakEvidence.calls.some(call => call.method === "POST" || call.method === "PATCH"), false);
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log("Cover-only Library importer tests passed: scoped cover upsert, pointer verification, no storage writes, stale-edition rejection, and cover-specific rights evidence.");
