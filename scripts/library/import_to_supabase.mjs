import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const defaultDataRoot = path.join(ROOT, "apps/lycium-web/public/library-data");
const args = process.argv.slice(2);
const valueAfter = name => { const index = args.indexOf(name); return index < 0 ? undefined : args[index + 1]; };
const argValue = name => args.find(value => value.startsWith(`${name}=`))?.slice(name.length + 1) ?? valueAfter(name);
const apply = args.includes("--apply");
const contentOnly = args.includes("--content-only");
const coversOnly = args.includes("--covers-only");
const publicationFilter = argValue("--publication");
const manifestPath = path.resolve(argValue("--manifest") ?? path.join(defaultDataRoot, "manifest.json"));
const dataRoot = path.resolve(argValue("--data-root") ?? path.dirname(manifestPath));
const apiRoot = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const adminKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const publicBucket = process.env.SUPABASE_LIBRARY_PUBLIC_BUCKET ?? "library-public";
const privateBucket = process.env.SUPABASE_LIBRARY_PRIVATE_BUCKET ?? "library-private";
const sourceArtifactRoot = path.resolve(process.env.LYCIUM_LIBRARY_SOURCE_ARTIFACT_DIR ?? path.join(ROOT, "scripts/library/source-artifacts"));
const BATCH_SIZE = 250;
const VERIFY_BATCH_SIZE = 40;
const STORAGE_DELETE_BATCH_SIZE = 1000;
const REST_PAGE_SIZE = 500;
const errors = [];
const warnings = [];
const publications = [];
const editions = [];
const sources = [];
const nodes = [];
const passages = [];
const assets = [];
const uploadedAssets = [];
const localAssetById = new Map();
const allNodeIds = new Set();
const allPassageIds = new Set();
const allAssetIds = new Set();
const selectedPublicAssetsBeforeImport = [];

function fail(message) { errors.push(message); }
function requireString(value, label) {
  if (typeof value !== "string" || !value.trim()) { fail(`${label} is required.`); return ""; }
  return value.trim();
}
function statusOf(value, fallback = "draft") { return ["draft", "published", "restricted"].includes(value) ? value : fallback; }
function hasReviewRequiredStatus(value) {
  if (Array.isArray(value)) return value.some(hasReviewRequiredStatus);
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([key, child]) =>
    (key === "status" && child === "review-required") || hasReviewRequiredStatus(child)
  );
}
function isRedistributable(identifier) {
  const normalized = String(identifier ?? "").toUpperCase().replaceAll("_", "-").replaceAll(" ", "-");
  return normalized === "CC0" || normalized === "PUBLIC-DOMAIN" || /^CC-BY-(SA-)?\d/.test(normalized);
}
function contentAddressedPath(digest) { return `sha256/${digest.slice(0, 2)}/${digest}`; }
function sourceId(type, id) { return `library-source:${type}:${id}`; }
function resolveLocal(relative, label) {
  const resolved = path.resolve(dataRoot, relative);
  if (resolved !== dataRoot && !resolved.startsWith(`${dataRoot}${path.sep}`)) throw new Error(`${label} escapes the Library data directory.`);
  return resolved;
}
async function loadJson(relative, label) {
  const fullPath = resolveLocal(relative, label);
  return JSON.parse(await readFile(fullPath, "utf8"));
}
function licenseIsValid(license, label) {
  if (!license || typeof license !== "object") { fail(`${label}: license metadata is missing.`); return false; }
  const id = requireString(license.identifier, `${label}: license identifier`);
  requireString(license.attribution, `${label}: attribution`);
  if (license.url && !/^https?:\/\//i.test(license.url)) fail(`${label}: license URL must use HTTP or HTTPS.`);
  return isRedistributable(id);
}

async function validateAndBuild() {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.contractVersion !== "library-v1") fail(`Unsupported Library contract version: ${manifest.contractVersion ?? "missing"}.`);
  if (!Array.isArray(manifest.publications) || !Array.isArray(manifest.editions)) fail("Manifest must contain publication and edition arrays.");
  const selected = publicationFilter ? manifest.publications.filter(item => item.id === publicationFilter) : manifest.publications;
  if (contentOnly && coversOnly) fail("Choose either --content-only or --covers-only, not both.");
  if (contentOnly && !publicationFilter) fail("--content-only requires --publication so the content update is explicitly scoped.");
  if (coversOnly && !publicationFilter) fail("--covers-only requires --publication so the cover update is explicitly scoped.");
  if (!selected.length) fail(publicationFilter ? `Publication not found: ${publicationFilter}` : "No publications are present in the manifest.");
  const selectedIds = new Set(selected.map(item => item.id));

  for (const publication of selected) {
    const label = `publication ${publication.id ?? "(missing id)"}`;
    const id = requireString(publication.id, `${label} id`);
    requireString(publication.title, `${label} title`);
    requireString(publication.publisher, `${label} publisher`);
    const sourceUrl = requireString(publication.sourceUrl, `${label} source URL`);
    if (!/^https?:\/\//i.test(sourceUrl)) fail(`${label}: source URL must use HTTP or HTTPS.`);
    if (!Array.isArray(publication.subjects) || !Array.isArray(publication.authors)) fail(`${label}: subjects and authors must be arrays.`);
    const licensable = licenseIsValid(publication.license, label);
    const publicationStatus = statusOf(publication.status);
    if (publication.status !== publicationStatus) fail(`${label}: status must explicitly be draft, published, or restricted.`);
    if (publicationStatus === "published" && !licensable) fail(`${label}: a published record requires a redistribution-compatible license.`);
    const publicationSourceId = sourceId("publication", id);
    sources.push({
      id: publicationSourceId, source_kind: "publisher", source_url: sourceUrl,
      external_identifier: publication.isbn ?? publication.externalIdentifiers?.[0]?.value ?? null,
      source_version: publication.publishedAt ?? null, license: publication.license,
      metadata: { record_type: "publication", publication_id: id }, status: publicationStatus,
    });
    publications.push({
      id, title: publication.title, subtitle: publication.subtitle ?? null, description: publication.description ?? null,
      publication_type: publication.publicationType ?? "textbook",
      authors: publication.authors, editors: publication.editors ?? [], publisher: publication.publisher,
      published_at: publication.publishedAt ?? null, subjects: publication.subjects, tags: publication.tags ?? [],
      language: publication.language ?? "en", academic_level: publication.academicLevel ?? null, source_url: sourceUrl,
      source_record_id: publicationSourceId, cover_asset_id: null, license: publication.license,
      isbn: publication.isbn ?? null, external_identifiers: publication.externalIdentifiers ?? [], status: publicationStatus,
    });

    const associated = manifest.editions.filter(edition => edition.publicationId === id);
    if (!associated.length) fail(`${label}: no editions are linked from the manifest.`);
    for (const edition of associated) {
      const editionLabel = `edition ${edition.id ?? "(missing id)"}`;
      const editionId = requireString(edition.id, `${editionLabel} id`);
      if (!selectedIds.has(edition.publicationId)) continue;
      const editionStatus = statusOf(edition.status, publicationStatus);
      if (editionStatus === "published" && hasReviewRequiredStatus(edition)) {
        const message = `${editionLabel}: extracted content has review-required quality evidence and cannot be applied as published.`;
        if (apply) fail(message);
        else warnings.push(`${message} Review the extraction before production import.`);
      }
      if (edition.status !== undefined && edition.status !== editionStatus) fail(`${editionLabel}: status must be draft, published, or restricted.`);
      if (editionStatus === "published" && publicationStatus !== "published") fail(`${editionLabel}: cannot be published while its publication is not published.`);
      const editionSourceUrl = requireString(edition.sourceUrl, `${editionLabel} source URL`);
      const editionSourceId = sourceId("edition", editionId);
      sources.push({
        id: editionSourceId, source_kind: "repository", source_url: editionSourceUrl,
        external_identifier: null, source_version: edition.version ?? null,
        content_sha256: edition.sourceArtifactSha256 ?? null, license: publication.license,
        metadata: { record_type: "edition", publication_id: id, edition_id: editionId, source_artifact_name: edition.sourceArtifactName ?? null }, status: editionStatus,
      });
      const nodeRows = [];
      const editionNodeIds = new Set();
      const appendNodes = async (children, parentId = null) => {
        for (let order = 0; order < (children ?? []).length; order += 1) {
          const node = children[order];
          if (!node || typeof node !== "object") { fail(`${editionLabel}: malformed document node.`); continue; }
          const nodeId = requireString(node.id, `${editionLabel} node id`);
          if (allNodeIds.has(nodeId)) fail(`Content node ID is duplicated across editions: ${nodeId}`);
          allNodeIds.add(nodeId); editionNodeIds.add(nodeId);
          let blocks = Array.isArray(node.blocks) ? node.blocks : [];
          if (node.contentPath) {
            try {
              const shard = await loadJson(node.contentPath, `${editionLabel} content shard`);
              if (shard.editionId !== editionId || shard.contentNodeId !== nodeId || !Array.isArray(shard.blocks)) fail(`${editionLabel}/${nodeId}: content shard references do not match.`);
              else blocks = shard.blocks;
            } catch (error) { fail(`${editionLabel}/${nodeId}: could not read content shard: ${error.message}`); }
          }
          const visibleBlocks = blocks.filter(block => {
            if (block?.withheld) return false;
            if (block?.license?.identifier && !isRedistributable(block.license.identifier)) return false;
            return true;
          });
          const row = {
            id: nodeId, edition_id: editionId, parent_node_id: parentId,
            stable_anchor: node.stableAnchor ?? nodeId, title: requireString(node.title, `${editionLabel}/${nodeId} title`),
            kind: node.kind, sort_order: order, source_page: node.sourcePage ?? null, source_url: node.sourceUrl ?? editionSourceUrl,
            content_path: node.contentPath ?? null, attribution: node.attribution ?? null,
            license: node.license ?? publication.license, blocks: visibleBlocks,
          };
          nodeRows.push(row);
          nodes.push(row);
          if (blocks.length !== visibleBlocks.length) warnings.push(`${editionLabel}/${nodeId}: excluded ${blocks.length - visibleBlocks.length} withheld content block(s).`);
          await appendNodes(node.children, nodeId);
        }
      };
      await appendNodes(edition.content);
      const searchIndex = edition.searchIndexPath ? await loadJson(edition.searchIndexPath, `${editionLabel} search index`) : { passages: edition.passages ?? [] };
      if (!Array.isArray(searchIndex.passages)) fail(`${editionLabel}: search index must contain a passage array.`);
      let importedPassages = 0;
      for (const passage of searchIndex.passages ?? []) {
        if (passage.status === "withheld" || passage.status === "restricted") { warnings.push(`${editionLabel}: excluded ${passage.status} passage ${passage.id}.`); continue; }
        if (passage.status !== undefined && !["draft", "published"].includes(passage.status)) fail(`${editionLabel}/${passage.id}: passage status must be draft, published, restricted, or withheld.`);
        const passageId = requireString(passage.id, `${editionLabel} passage id`);
        if (allPassageIds.has(passageId)) fail(`Passage ID is duplicated across editions: ${passageId}`);
        allPassageIds.add(passageId);
        if (!editionNodeIds.has(passage.contentNodeId)) fail(`${editionLabel}/${passageId}: passage references a missing content node.`);
        requireString(passage.text, `${editionLabel}/${passageId} text`);
        const passageLicense = passage.license ?? publication.license;
        const passageRedistributable = licenseIsValid(passageLicense, `${editionLabel}/${passageId}`);
        if (editionStatus === "published" && !passageRedistributable) {
          warnings.push(`${editionLabel}: excluded passage ${passageId} because its redistribution rights are not clear.`);
          continue;
        }
        const page = passage.sourcePage ?? null;
        if (page !== null && (!Number.isInteger(page) || page < 1)) fail(`${editionLabel}/${passageId}: source page must be a positive integer.`);
        passages.push({
          id: passageId, edition_id: editionId, content_node_id: passage.contentNodeId,
          stable_anchor: passage.stableAnchor ?? passageId, passage_text: passage.text,
          source_page: page, source_url: passage.sourceUrl ?? editionSourceUrl,
          attribution: passage.attribution ?? passageLicense.attribution, license: passageLicense,
          status: editionStatus === "published" ? statusOf(passage.status, editionStatus) : editionStatus,
        });
        importedPassages += 1;
      }

      let importedAssets = 0;
      for (const asset of edition.assets ?? []) {
        const assetId = requireString(asset.id, `${editionLabel} asset id`);
        if (allAssetIds.has(assetId)) fail(`Asset ID is duplicated across editions: ${assetId}`);
        allAssetIds.add(assetId);
        if (asset.contentNodeId && !editionNodeIds.has(asset.contentNodeId)) fail(`${editionLabel}/${assetId}: asset references a missing content node.`);
        const assetPath = resolveLocal(asset.path, `${editionLabel}/${assetId}`);
        let bytes;
        try { bytes = await readFile(assetPath); } catch (error) { fail(`${editionLabel}/${assetId}: asset file is missing (${error.message}).`); continue; }
        const digest = createHash("sha256").update(bytes).digest("hex");
        if (asset.sha256 && asset.sha256.toLowerCase() !== digest) fail(`${editionLabel}/${assetId}: SHA-256 does not match the manifest.`);
        const redistributable = licenseIsValid(asset.license, `${editionLabel}/${assetId}`);
        const externalCoverUrl = coversOnly ? requireString(asset.externalUrl, `${editionLabel}/${assetId} external cover URL`) : null;
        const repositoryCoverUrl = /^https:\/\/raw\.githubusercontent\.com\/protheuslabs\/Lycium\/[0-9a-f]{40}\/apps\/lycium-web\/public\/library-covers\/[a-z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(externalCoverUrl ?? "");
        if (coversOnly) {
          if (asset.license?.evidenceScope !== "cover-image") fail(`${editionLabel}/${assetId}: cover rights evidence scope must be cover-image.`);
          if (!/^https:\/\//i.test(asset.license?.evidenceUrl ?? "")) fail(`${editionLabel}/${assetId}: cover rights evidence URL must use HTTPS.`);
          requireString(asset.license?.evidenceType, `${editionLabel}/${assetId}: cover rights evidence type`);
        }
        if (coversOnly && (asset.contentNodeId || assetId !== publication.coverAssetId || !repositoryCoverUrl || !/^image\/(?:jpeg|png|webp)$/i.test(asset.mediaType ?? ""))) {
          fail(`${editionLabel}/${assetId}: --covers-only accepts only the selected image cover at an immutable Lycium repository HTTPS URL.`);
        }
        const accessLevel = editionStatus === "published" && redistributable ? "public" : "restricted";
        const bucket = accessLevel === "public" ? publicBucket : privateBucket;
            const storagePath = contentAddressedPath(digest);
        const fileStats = await stat(assetPath);
        const row = {
          id: assetId, edition_id: editionId, content_node_id: asset.contentNodeId ?? null,
          asset_kind: asset.contentNodeId ? "figure" : asset.id === publication.coverAssetId ? "cover" : "supplemental",
          storage_bucket: coversOnly ? null : bucket, storage_path: coversOnly ? null : storagePath, external_url: externalCoverUrl,
          media_type: asset.mediaType, content_sha256: digest, file_size_bytes: fileStats.size,
          alt: asset.alt ?? null, caption: asset.caption ?? null, attribution: asset.attribution,
          license: asset.license, access_level: accessLevel, source_record_id: editionSourceId,
          provenance: { source_path: asset.path, original_asset_id: asset.id }, status: editionStatus,
        };
        assets.push(row);
        localAssetById.set(assetId, { filePath: assetPath, row });
        if (!coversOnly) uploadedAssets.push({ row, filePath: assetPath, redistributable });
        importedAssets += 1;
      }
      if (edition.originalDocumentPath) {
        if (!edition.originalDocumentRedistributable) {
          warnings.push(`${editionLabel}: original document is not explicitly cleared for redistribution and will not be copied to public storage.`);
        } else if (editionStatus === "published") {
          const originalPath = resolveLocal(edition.originalDocumentPath, `${editionLabel} original document`);
          try {
            const bytes = await readFile(originalPath);
            const digest = createHash("sha256").update(bytes).digest("hex");
            const storagePath = contentAddressedPath(digest);
            assets.push({ id: `original-document:${editionId}`, edition_id: editionId, content_node_id: null, asset_kind: "original-document", storage_bucket: publicBucket, storage_path: storagePath, external_url: null, media_type: "application/pdf", content_sha256: digest, file_size_bytes: bytes.length, alt: `${publication.title} original document`, caption: null, attribution: publication.license.attribution, license: publication.license, access_level: "public", source_record_id: editionSourceId, provenance: { source_path: edition.originalDocumentPath }, status: editionStatus });
            uploadedAssets.push({ row: assets.at(-1), filePath: originalPath, redistributable: true });
            importedAssets += 1;
          } catch (error) { fail(`${editionLabel}: cleared original document could not be read: ${error.message}`); }
        }
      }
      if (edition.sourceArtifactName) {
        const artifactPath = path.resolve(sourceArtifactRoot, path.basename(edition.sourceArtifactName));
        try {
          const bytes = await readFile(artifactPath);
          const digest = createHash("sha256").update(bytes).digest("hex");
          if (edition.sourceArtifactSha256 && digest !== edition.sourceArtifactSha256.toLowerCase()) fail(`${editionLabel}: source artifact hash does not match the manifest.`);
          const extension = path.extname(artifactPath).toLowerCase();
          const mediaType = extension === ".pdf" ? "application/pdf" : extension === ".epub" ? "application/epub+zip" : "application/octet-stream";
          const storagePath = contentAddressedPath(digest);
          const row = {
            id: `source-artifact:${editionId}`, edition_id: editionId, content_node_id: null,
            asset_kind: "source-artifact", storage_bucket: privateBucket, storage_path: storagePath,
            external_url: null, media_type: mediaType, content_sha256: digest, file_size_bytes: bytes.length,
            alt: null, caption: `Restricted acquisition artifact: ${path.basename(artifactPath)}`,
            attribution: publication.license.attribution, license: publication.license,
            access_level: "restricted", source_record_id: editionSourceId,
            provenance: { artifact_name: path.basename(artifactPath), redistribution: "private-archive-only" }, status: editionStatus,
          };
          assets.push(row);
          uploadedAssets.push({ row, filePath: artifactPath, redistributable: false });
          importedAssets += 1;
        } catch (error) {
          if (error.code === "ENOENT") warnings.push(`${editionLabel}: source acquisition artifact is not in ${sourceArtifactRoot}; its name, hash, and provenance remain recorded.`);
          else fail(`${editionLabel}: could not read source acquisition artifact: ${error.message}`);
        }
      }
      const editionStatusValue = statusOf(edition.status, publicationStatus);
      editions.push({
        id: editionId, publication_id: id, version: edition.version ?? "unspecified", published_at: edition.publishedAt ?? null,
        source_url: editionSourceUrl, source_record_id: editionSourceId,
        extraction_revision: Number(edition.extractionRevision ?? (String(edition.id).match(/-r(\d+)$/)?.[1] ?? 1)),
        language: edition.language ?? publication.language ?? "en", academic_level: edition.academicLevel ?? publication.academicLevel ?? null,
        page_count: edition.importReport?.sourcePageCount ?? null, import_report: edition.importReport,
        status: editionStatusValue,
      });
      if (publication.coverAssetId && !localAssetById.has(publication.coverAssetId)) fail(`${label}: cover asset ${publication.coverAssetId} is not present in an imported edition.`);
      if (edition.importReport?.warnings?.length) warnings.push(`${editionLabel}: ${edition.importReport.warnings.length} extraction warning(s) recorded.`);
      console.log(`Validated ${editionLabel}: ${nodeRows.length} nodes, ${importedPassages} passages, ${importedAssets} local assets.`);
    }
  }
  return manifest;
}

function apiHeaders() {
  return { apikey: adminKey, Authorization: `Bearer ${adminKey}`, Accept: "application/json", "Content-Type": "application/json" };
}
async function apiRequest(endpoint, init = {}) {
  const response = await fetch(`${apiRoot}${endpoint}`, { ...init, headers: { ...apiHeaders(), ...init.headers } });
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${endpoint} failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
async function apiGetAll(endpoint) {
  const rows = [];
  let start = 0;
  while (true) {
    const response = await fetch(`${apiRoot}${endpoint}`, {
      headers: { ...apiHeaders(), "Range-Unit": "items", Range: `${start}-${start + REST_PAGE_SIZE - 1}` },
    });
    if (!response.ok) throw new Error(`GET ${endpoint} failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
    const page = await response.json();
    rows.push(...page);
    if (page.length === 0) break;
    const match = response.headers.get("Content-Range")?.match(/^(\d+)-(\d+)\/(\d+|\*)$/);
    if (match) {
      start = Number(match[2]) + 1;
      if (match[3] !== "*" && start >= Number(match[3])) break;
    } else {
      if (page.length < REST_PAGE_SIZE) break;
      start += page.length;
    }
  }
  return rows;
}
async function verifyRows(table, rows) {
  const expected = new Set(rows.map(row => row.id));
  for (let start = 0; start < rows.length; start += VERIFY_BATCH_SIZE) {
    const ids = rows.slice(start, start + VERIFY_BATCH_SIZE).map(row => row.id);
    const query = new URLSearchParams({ select: "id", id: `in.(${ids.join(",")})` });
    const found = await apiRequest(`/rest/v1/${table}?${query}`);
    for (const row of found) expected.delete(row.id);
  }
  if (expected.size) throw new Error(`Post-import verification failed for ${table}: ${expected.size} expected row(s) are missing.`);
  console.log(`Verified ${table}: ${rows.length}/${rows.length}`);
}
async function upsert(table, rows) {
  // PostgREST requires every object in a bulk insert/upsert payload to expose
  // the same keys. Different source record kinds populate different optional
  // columns, so normalize rows across the whole table before batching.
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const normalizedRows = rows.map(row => Object.fromEntries(columns.map(column => [column, row[column] ?? null])));
  for (let start = 0; start < normalizedRows.length; start += BATCH_SIZE) {
    const batch = normalizedRows.slice(start, start + BATCH_SIZE);
    await apiRequest(`/rest/v1/${table}?on_conflict=id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(batch) });
    console.log(`Upserted ${table}: ${Math.min(start + batch.length, rows.length)}/${rows.length}`);
  }
}
async function uploadAssets() {
  const uploaded = new Set();
  for (const { row, filePath } of uploadedAssets) {
    const key = `${row.storage_bucket}/${row.storage_path}`;
    if (uploaded.has(key)) continue;
    uploaded.add(key);
    const body = await readFile(filePath);
    const endpoint = `/storage/v1/object/${encodeURIComponent(row.storage_bucket)}/${row.storage_path.split("/").map(encodeURIComponent).join("/")}`;
    if (body.length <= 6 * 1024 * 1024) {
      await apiRequest(endpoint, { method: "POST", headers: { "Content-Type": row.media_type, "x-upsert": "true" }, body });
      continue;
    }
    // Supabase recommends TUS for files over 6 MiB. Keep the original PDF
    // upload on the same Storage provider while avoiding a single fragile
    // 40 MiB request from the importer.
    const storageRoot = apiRoot.replace(/\.supabase\.co$/i, ".storage.supabase.co");
    const create = await fetch(`${storageRoot}/storage/v1/upload/resumable`, {
      method: "POST",
      headers: {
        apikey: adminKey, Authorization: `Bearer ${adminKey}`, "Tus-Resumable": "1.0.0",
        "Upload-Length": String(body.length), "x-upsert": "true",
        "Upload-Metadata": [
          ["bucketName", row.storage_bucket], ["objectName", `${row.storage_path}`],
          ["contentType", row.media_type], ["cacheControl", "3600"],
        ].map(([name, value]) => `${name} ${Buffer.from(value).toString("base64")}`).join(","),
      },
    });
    if (!create.ok) throw new Error(`TUS upload initialization failed (${create.status}): ${(await create.text()).slice(0, 500)}`);
    const location = create.headers.get("Location");
    if (!location) throw new Error("TUS upload initialization returned no upload location.");
    const uploadUrl = new URL(location, `${storageRoot}/`).href;
    const chunkSize = 6 * 1024 * 1024;
    for (let offset = 0; offset < body.length;) {
      const chunk = body.subarray(offset, Math.min(offset + chunkSize, body.length));
      const response = await fetch(uploadUrl, {
        method: "PATCH",
        headers: {
          apikey: adminKey, Authorization: `Bearer ${adminKey}`, "Tus-Resumable": "1.0.0",
          "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream",
        },
        body: chunk,
      });
      if (!response.ok) throw new Error(`TUS upload chunk failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
      const nextOffset = Number(response.headers.get("Upload-Offset"));
      if (!Number.isFinite(nextOffset) || nextOffset !== offset + chunk.length) throw new Error("TUS upload returned an unexpected byte offset.");
      offset = nextOffset;
      console.log(`Uploaded ${row.storage_bucket}/${row.storage_path}: ${offset}/${body.length} bytes`);
    }
  }
  console.log(`Uploaded or refreshed ${uploadedAssets.length} idempotent Storage object(s).`);
}
async function rememberExistingPublicAssets(manifest) {
  const selected = manifest.publications.filter(item => !publicationFilter || item.id === publicationFilter);
  const selectedEditionIds = manifest.editions.filter(edition => selected.some(publication => publication.id === edition.publicationId)).map(edition => edition.id);
  for (let start = 0; start < selectedEditionIds.length; start += 100) {
    const ids = selectedEditionIds.slice(start, start + 100);
    const query = new URLSearchParams({ select: "id,edition_id,storage_bucket,storage_path", edition_id: `in.(${ids.join(",")})`, storage_bucket: `eq.${publicBucket}`, access_level: "eq.public" });
    selectedPublicAssetsBeforeImport.push(...await apiGetAll(`/rest/v1/library_assets?${query}`));
  }
}
async function promoteCurrentEditions(manifest) {
  const selected = manifest.publications.filter(item => !publicationFilter || item.id === publicationFilter);
  for (const publication of selected) {
    const associated = manifest.editions.filter(edition => edition.publicationId === publication.id);
    const currentId = publication.editionIds?.[0] ?? associated[0]?.id;
    const current = associated.find(edition => edition.id === currentId);
    const editionId = current && statusOf(current.status, statusOf(publication.status)) === "published" ? currentId : null;
    await apiRequest("/rest/v1/rpc/promote_library_edition", {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ p_publication_id: publication.id, p_edition_id: editionId }),
    });
  }
}
async function removeOrphanedPublicAssets() {
  const candidates = [...new Set(selectedPublicAssetsBeforeImport
    .filter(row => row.storage_bucket === publicBucket && typeof row.storage_path === "string")
    .map(row => row.storage_path))];
  const retained = new Set();
  for (let start = 0; start < candidates.length; start += 100) {
    const paths = candidates.slice(start, start + 100);
    const query = new URLSearchParams({
      select: "storage_path,edition:library_editions!inner(status,publication_id)",
      storage_bucket: `eq.${publicBucket}`, storage_path: `in.(${paths.join(",")})`,
      access_level: "eq.public", status: "eq.published",
      "edition.status": "eq.published",
    });
    const references = await apiGetAll(`/rest/v1/library_assets?${query}`);
    const publicationIds = [...new Set(references
      .map(reference => reference.edition?.publication_id)
      .filter(value => typeof value === "string"))];
    const publishedIds = new Set();
    for (let publicationStart = 0; publicationStart < publicationIds.length; publicationStart += 100) {
      const ids = publicationIds.slice(publicationStart, publicationStart + 100);
      const publicationQuery = new URLSearchParams({ select: "id", id: `in.(${ids.join(",")})`, status: "eq.published" });
      for (const publication of await apiGetAll(`/rest/v1/library_publications?${publicationQuery}`)) publishedIds.add(publication.id);
    }
    for (const reference of references) {
      if (typeof reference.storage_path === "string" && publishedIds.has(reference.edition?.publication_id)) retained.add(reference.storage_path);
    }
  }
  const orphaned = candidates.filter(storagePath => !retained.has(storagePath));
  for (let start = 0; start < orphaned.length; start += STORAGE_DELETE_BATCH_SIZE) {
    await apiRequest(`/storage/v1/object/${encodeURIComponent(publicBucket)}`, {
      method: "DELETE", body: JSON.stringify({ prefixes: orphaned.slice(start, start + STORAGE_DELETE_BATCH_SIZE) }),
    });
  }
  if (orphaned.length) console.log(`Removed ${orphaned.length} previously public Storage object(s) with no published references.`);
}
async function updatePublicationCovers(manifest) {
  for (const publication of manifest.publications.filter(item => !publicationFilter || item.id === publicationFilter)) {
    if (!publication.coverAssetId) continue;
    const asset = localAssetById.get(publication.coverAssetId);
    if (!asset || asset.row.access_level !== "public") continue;
    await apiRequest(`/rest/v1/library_publications?id=eq.${encodeURIComponent(publication.id)}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ cover_asset_id: publication.coverAssetId }),
    });
  }
}

async function requirePublishedContentParents() {
  for (const publication of publications) {
    const rows = await apiRequest(`/rest/v1/library_publications?id=eq.${encodeURIComponent(publication.id)}&select=id,status`);
    if (!Array.isArray(rows) || !rows.some(row => row.id === publication.id && row.status === "published")) {
      throw new Error(`Content-only import requires existing published publication ${publication.id}.`);
    }
  }
  for (const edition of editions) {
    const select = coversOnly ? "id,status,is_current" : "id,status";
    const rows = await apiRequest(`/rest/v1/library_editions?id=eq.${encodeURIComponent(edition.id)}&publication_id=eq.${encodeURIComponent(edition.publication_id)}&select=${select}`);
    if (!Array.isArray(rows) || !rows.some(row => row.id === edition.id && row.status === "published" && (!coversOnly || row.is_current === true))) {
      throw new Error(`${coversOnly ? "Cover-only import requires the existing published current edition" : "Content-only import requires existing published edition"} ${edition.id}.`);
    }
  }
}

try {
  const manifest = await validateAndBuild();
  if (errors.length) {
    console.error(`\nValidation failed with ${errors.length} error(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log(`\nValidation passed: ${publications.length} publication(s), ${editions.length} edition(s), ${nodes.length} node(s), ${passages.length} searchable passage(s), ${assets.length} asset record(s).`);
    if (warnings.length) console.log(`Import report: ${warnings.length} warning(s); first: ${warnings[0]}`);
    if (!apply) {
      console.log(contentOnly
        ? "Dry run only. Pass --apply to upsert content nodes and passages only."
        : coversOnly
          ? "Dry run only. Pass --apply to register cover asset metadata and the publication cover pointer only."
          : "Dry run only. Pass --apply to upsert records and assets.");
    } else {
      if (!apiRoot || !/^https?:\/\//i.test(apiRoot)) throw new Error("Set SUPABASE_URL to an authorized Supabase project URL before applying.");
      if (!adminKey) throw new Error("Set SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) before applying. Never use this key in frontend configuration.");
      if (contentOnly) {
        await requirePublishedContentParents();
        await upsert("library_content_nodes", nodes);
        await upsert("library_passages", passages);
        await verifyRows("library_content_nodes", nodes);
        await verifyRows("library_passages", passages);
        console.log("Content-only import complete. Publication metadata, editions, assets, and storage were not changed.");
      } else if (coversOnly) {
        if (publications.length !== 1) throw new Error("--covers-only must select exactly one publication.");
        if (nodes.length || passages.length) throw new Error("--covers-only manifests must not include content nodes or searchable passages.");
        const coverAssets = assets.filter(asset => asset.asset_kind === "cover");
        if (!coverAssets.length || coverAssets.length !== assets.length) {
          throw new Error("--covers-only accepts cover assets only; the selected import must contain at least one cover and no other assets.");
        }
        if (coverAssets.some(asset => asset.access_level !== "public" || asset.storage_bucket || asset.storage_path || !/^https:\/\//i.test(asset.external_url ?? ""))) {
          throw new Error("--covers-only requires redistributable public HTTPS cover URLs and forbids managed-storage uploads.");
        }
        const requestedCoverId = manifest.publications.find(item => item.id === publications[0].id)?.coverAssetId;
        if (!requestedCoverId || coverAssets.some(asset => asset.id !== requestedCoverId)) {
          throw new Error("The selected publication must point to the sole selected cover asset.");
        }
        await requirePublishedContentParents();
        await upsert("library_assets", coverAssets);
        await updatePublicationCovers(manifest);
        await verifyRows("library_assets", coverAssets);
        const assetReadback = await apiRequest(`/rest/v1/library_assets?id=eq.${encodeURIComponent(coverAssets[0].id)}&select=id,edition_id,asset_kind,external_url,content_sha256,access_level,storage_bucket,storage_path`);
        const persistedAsset = Array.isArray(assetReadback) ? assetReadback.find(row => row.id === coverAssets[0].id) : null;
        if (!persistedAsset || persistedAsset.edition_id !== coverAssets[0].edition_id || persistedAsset.asset_kind !== "cover" || persistedAsset.external_url !== coverAssets[0].external_url || persistedAsset.content_sha256 !== coverAssets[0].content_sha256 || persistedAsset.access_level !== "public" || persistedAsset.storage_bucket !== null || persistedAsset.storage_path !== null) {
          throw new Error(`Cover asset read-back verification failed for ${coverAssets[0].id}.`);
        }
        const readBack = await apiRequest(`/rest/v1/library_publications?id=eq.${encodeURIComponent(publications[0].id)}&select=id,cover_asset_id`);
        if (!Array.isArray(readBack) || !readBack.some(row => row.id === publications[0].id && row.cover_asset_id === requestedCoverId)) {
          throw new Error(`Cover pointer verification failed for ${publications[0].id}.`);
        }
        console.log("Cover-only import complete. Publication and edition metadata, document assets, and managed storage were not changed.");
      } else {
        await rememberExistingPublicAssets(manifest);
        await upsert("source_records", sources);
        await upsert("library_publications", publications);
        await upsert("library_editions", editions);
        await upsert("library_content_nodes", nodes);
        await upsert("library_passages", passages);
        await uploadAssets();
        await upsert("library_assets", assets);
        await updatePublicationCovers(manifest);
        for (const [table, rows] of [["source_records", sources], ["library_publications", publications], ["library_editions", editions], ["library_content_nodes", nodes], ["library_passages", passages], ["library_assets", assets]]) await verifyRows(table, rows);
        await promoteCurrentEditions(manifest);
        await removeOrphanedPublicAssets();
        console.log("Import complete. Re-running with the same manifest is safe; each table and storage path is upserted by stable ID.");
      }
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Library import failed.");
  process.exitCode = 1;
}
