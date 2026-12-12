#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { verifyExternalPdfUrl } from "./verify_external_pdf.mjs";

const ORIGIN = process.env.LYCIUM_DEPLOYED_ORIGIN || "https://protheuslabs.github.io";
const WRITE_RETRIES = 2;

function parseArgs(argv) {
  const args = { dryRun: false, approve: false, configs: [] };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--approve") args.approve = true;
    else if (argv[i] === "--config" && argv[i + 1]) args.configs.push(argv[++i]);
  }
  return args;
}

function validateConfig(config) {
  for (const key of ["publicationId", "title", "authors", "publisher", "subjects", "sourceUrl", "license", "edition"]) {
    if (config[key] === undefined || config[key] === null || config[key] === "") throw new Error(`Missing required field: ${key}`);
  }
  if (!config.edition.id || !config.edition.externalUrl) throw new Error("Missing edition.id or edition.externalUrl");
  if (config.edition.deliveryMode && !["pdfjs_range", "pdfjs_full", "federated"].includes(config.edition.deliveryMode)) {
    throw new Error("edition.deliveryMode must be pdfjs_range, pdfjs_full, or federated.");
  }
  for (const [label, value] of [["sourceUrl", config.sourceUrl], ["edition.externalUrl", config.edition.externalUrl], ["license.url", config.license.url]]) {
    if (value && !/^https:\/\//i.test(value)) throw new Error(`${label} must use HTTPS.`);
  }
  return config;
}

function rowsForConfig(config, verification) {
  const sourceRecordId = `library-source:publication:${config.publicationId}`;
  const editionSourceRecordId = `library-source:edition:${config.edition.id}`;
  const accessedAt = new Date().toISOString();
  const license = {
    ...config.license,
    name: config.license.name,
    identifier: config.license.identifier ?? null,
    url: config.license.url ?? null,
    attribution: config.license.attribution,
  };
  const deliveryMode = config.edition.deliveryMode ?? (verification.classification === "external_range" ? "pdfjs_range" : "pdfjs_full");
  const provenance = {
    delivery: "external_http",
    deliveryMode,
    sourceRecordId: editionSourceRecordId,
    verifiedAt: accessedAt,
    endpoint: verification.finalUrl,
    httpStatus: verification.status,
    requestedRange: verification.requestedRange,
    returnedBytes: verification.returnedBytes,
    rangeObserved: verification.rangeObserved,
    rangeAdvertised: verification.acceptRangesAdvertised,
    contentRange: verification.contentRange ?? null,
    cors: {
      allowOrigin: verification.allowOrigin,
      contentRangeExposed: verification.contentRangeExposed,
      exposedHeaders: verification.corsExposedResponseHeaders,
    },
    browserRenderingVerified: false,
  };
  return {
    source: {
      id: sourceRecordId,
      source_kind: "publisher",
      source_url: config.sourceUrl,
      external_identifier: config.externalIdentifier ?? null,
      accessed_at: accessedAt,
      source_version: config.edition.version,
      content_sha256: null,
      license,
      metadata: { recordType: "publication", publicationId: config.publicationId },
      status: "draft",
    },
    editionSource: {
      id: editionSourceRecordId,
      source_kind: "repository",
      source_url: config.edition.externalUrl,
      external_identifier: config.edition.externalIdentifier ?? null,
      accessed_at: accessedAt,
      source_version: config.edition.version,
      content_sha256: null,
      license,
      metadata: { recordType: "edition", publicationId: config.publicationId, delivery: "external_http", verification: provenance },
      status: "draft",
    },
    publication: {
      id: config.publicationId,
      title: config.title,
      subtitle: config.subtitle ?? null,
      description: config.description ?? null,
      publication_type: config.publicationType ?? "textbook",
      authors: config.authors,
      editors: config.editors ?? [],
      publisher: config.publisher,
      published_at: config.publishedAt ?? null,
      subjects: config.subjects,
      tags: [...new Set([...(config.tags ?? []), "external-http"])],
      language: config.language ?? "en",
      academic_level: config.academicLevel ?? "Undergraduate",
      source_url: config.sourceUrl,
      source_record_id: sourceRecordId,
      cover_asset_id: null,
      license,
      isbn: config.isbn ?? null,
      external_identifiers: config.externalIdentifiers ?? [],
      status: "draft",
    },
    edition: {
      id: config.edition.id,
      publication_id: config.publicationId,
      version: config.edition.version,
      published_at: config.edition.publishedAt ?? null,
      source_url: verification.finalUrl,
      source_record_id: editionSourceRecordId,
      extraction_revision: config.edition.extractionRevision ?? 1,
      language: config.edition.language ?? config.language ?? "en",
      academic_level: config.edition.academicLevel ?? config.academicLevel ?? "Undergraduate",
      page_count: config.edition.pageCount ?? null,
      import_report: {
        status: "source-only",
        nodeCount: 0,
        passageCount: 0,
        assetCount: 1,
        warnings: ["No PDF binary was uploaded. PDF.js reads the source PDF directly."],
        deliveryMode,
        sourceVerification: verification,
      },
      is_current: false,
      status: "draft",
    },
    asset: {
      id: `original-document:${config.edition.id}`,
      edition_id: config.edition.id,
      content_node_id: null,
      asset_kind: "original-document",
      storage_bucket: null,
      storage_path: null,
      external_url: verification.finalUrl,
      media_type: "application/pdf",
      content_sha256: null,
      file_size_bytes: verification.totalBytes ?? config.edition.fileSizeBytes ?? null,
      alt: `${config.title} original PDF${config.authors.length ? ` by ${config.authors.join(", ")}` : ""}`,
      caption: "Externally hosted original PDF; served directly by its source provider.",
      attribution: license.attribution,
      license,
      access_level: "public",
      source_record_id: editionSourceRecordId,
      provenance,
      status: "draft",
    },
  };
}

function createSupabaseClient(baseUrl, key, fetchImpl = fetch) {
  const root = baseUrl.replace(/\/$/, "");
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" };
  async function request(path, init = {}) {
    let lastError;
    for (let attempt = 0; attempt <= WRITE_RETRIES; attempt += 1) {
      try {
        const response = await fetchImpl(`${root}${path}`, { ...init, headers: { ...headers, ...init.headers } });
        const text = await response.text();
        if (!response.ok) {
          if ([429, 500, 502, 503, 504].includes(response.status) && attempt < WRITE_RETRIES) {
            const delay = Math.min(400 * (2 ** attempt), 2000);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
          throw new Error(`${init.method ?? "GET"} ${path} failed (${response.status}): ${text.slice(0, 500)}`);
        }
        if (!text) return null;
        try { return JSON.parse(text); } catch { throw new Error(`Invalid JSON response from ${path}.`); }
      } catch (error) {
        lastError = error;
        if (attempt === WRITE_RETRIES || /failed \(4\d\d\)|Invalid JSON/.test(error.message)) throw error;
        await new Promise((resolve) => setTimeout(resolve, Math.min(400 * (2 ** attempt), 2000)));
      }
    }
    throw lastError ?? new Error(`Request failed: ${path}`);
  }
  async function upsert(table, row) {
    const result = await request(`/rest/v1/${table}?on_conflict=id`, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify([row]),
    });
    if (!Array.isArray(result) || result.length !== 1 || result[0].id !== row.id) {
      throw new Error(`Upsert ${table} did not return the expected row ${row.id}.`);
    }
    return result[0];
  }
  async function verify(table, id, checks = {}) {
    const query = new URLSearchParams({ select: "*", id: `eq.${id}`, limit: "1" });
    const rows = await request(`/rest/v1/${table}?${query}`);
    if (!Array.isArray(rows) || rows.length !== 1) throw new Error(`Readback failed for ${table} ${id}.`);
    for (const [keyName, expected] of Object.entries(checks)) {
      if (JSON.stringify(rows[0][keyName]) !== JSON.stringify(expected)) throw new Error(`Readback mismatch: ${table}.${keyName} for ${id}.`);
    }
    return rows[0];
  }
  return {
    upsert,
    verify,
    async publish(publicationId, editionId, sourceRecordIds) {
      await request(`/rest/v1/library_editions?id=eq.${encodeURIComponent(editionId)}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "published", is_current: false }),
      });
      await verify("library_editions", editionId, { status: "published", is_current: false });
      await request("/rest/v1/rpc/promote_library_edition", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ p_publication_id: publicationId, p_edition_id: editionId }),
      });
      await request(`/rest/v1/library_assets?id=eq.${encodeURIComponent(`original-document:${editionId}`)}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "published" }),
      });
      await verify("library_editions", editionId, { status: "published", is_current: true });
      await verify("library_assets", `original-document:${editionId}`, { status: "published" });
      for (const sourceRecordId of sourceRecordIds) {
        const promoted = await request(`/rest/v1/source_records?id=eq.${encodeURIComponent(sourceRecordId)}`, {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ status: "published" }),
        });
        if (!Array.isArray(promoted) || promoted.length !== 1 || promoted[0].id !== sourceRecordId || promoted[0].status !== "published") {
          throw new Error(`Publishing source record ${sourceRecordId} did not return the expected row.`);
        }
        await verify("source_records", sourceRecordId, { status: "published" });
      }
      await request(`/rest/v1/library_publications?id=eq.${encodeURIComponent(publicationId)}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "published" }),
      });
      await verify("library_publications", publicationId, { status: "published" });
    },
  };
}

export async function importExternalPublication(config, { client, origin = ORIGIN, verify = verifyExternalPdfUrl } = {}) {
  const checkedConfig = validateConfig(config);
  const requestedMode = checkedConfig.edition.deliveryMode;
  let verification;
  if (requestedMode === "pdfjs_full") {
    verification = await verify(checkedConfig.edition.externalUrl, { origin, requestRange: false });
  } else {
    verification = await verify(checkedConfig.edition.externalUrl, { origin, requestRange: true });
    if (!requestedMode && verification.classification === "external_range" && !verification.contentRangeExposed) {
      const fullFile = await verify(checkedConfig.edition.externalUrl, { origin, requestRange: false });
      if (fullFile.classification === "external_full") verification = fullFile;
    }
  }
  const deliveryAccepted = requestedMode === "federated"
    ? verification.classification === "external_link_only"
    : requestedMode === "pdfjs_full"
      ? verification.classification === "external_full"
      : requestedMode === "pdfjs_range"
        ? verification.classification === "external_range" && verification.contentRangeExposed
        : ["external_range", "external_full"].includes(verification.classification);
  if (!deliveryAccepted) {
    return { publicationId: config.publicationId, status: "skipped", verification };
  }
  if (!client) throw new Error("A database client is required to import a verified publication.");

  const rows = rowsForConfig(checkedConfig, verification);
  const steps = [
    ["source_records", rows.source],
    ["source_records", rows.editionSource],
    ["library_publications", rows.publication],
    ["library_editions", rows.edition],
    ["library_assets", rows.asset],
  ];
  const completed = [];
  try {
    for (const [table, row] of steps) {
      await client.upsert(table, row);
      await client.verify(table, row.id, { id: row.id });
      completed.push({ table, id: row.id });
    }
    await client.publish(config.publicationId, config.edition.id, [rows.source.id, rows.editionSource.id]);
    return { publicationId: config.publicationId, editionId: config.edition.id, status: "imported", verification, completed };
  } catch (error) {
    return {
      publicationId: config.publicationId,
      editionId: config.edition.id,
      status: "failed_recoverable_draft",
      verification,
      completed,
      error: error instanceof Error ? error.message : "Database operation failed.",
    };
  }
}

const args = parseArgs(process.argv);
const invokedAsScript = process.argv[1]
  && import.meta.url === new URL(process.argv[1], `file://${process.cwd()}/`).href;
if (invokedAsScript) {
  if (!args.configs.length) {
    console.error("Usage: node scripts/library/import_external_catalog.mjs --config <file.json> [--dry-run] [--approve]");
    process.exit(1);
  }
  const report = [];
  const baseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const client = args.approve && !args.dryRun && baseUrl && key ? createSupabaseClient(baseUrl, key) : null;
  for (const configPath of args.configs) {
    try {
      const config = validateConfig(JSON.parse(readFileSync(configPath, "utf8")));
      const requestedMode = config.edition.deliveryMode;
      let verification;
      if (requestedMode === "pdfjs_full") {
        verification = await verifyExternalPdfUrl(config.edition.externalUrl, { origin: ORIGIN, requestRange: false });
      } else {
        verification = await verifyExternalPdfUrl(config.edition.externalUrl, { origin: ORIGIN, requestRange: true });
        if (!requestedMode && verification.classification === "external_range" && !verification.contentRangeExposed) {
          const fullFile = await verifyExternalPdfUrl(config.edition.externalUrl, { origin: ORIGIN, requestRange: false });
          if (fullFile.classification === "external_full") verification = fullFile;
        }
      }
      const deliveryAccepted = requestedMode === "federated"
        ? verification.classification === "external_link_only"
        : requestedMode === "pdfjs_full"
          ? verification.classification === "external_full"
          : requestedMode === "pdfjs_range"
            ? verification.classification === "external_range" && verification.contentRangeExposed
            : ["external_range", "external_full"].includes(verification.classification);
      if (!deliveryAccepted) {
        report.push({ publicationId: config.publicationId, status: "skipped", verification });
      } else if (args.dryRun || !args.approve) {
        report.push({ publicationId: config.publicationId, status: args.dryRun ? "dry_run_ok" : "pending_approval", verification });
      } else if (!client) {
        report.push({ publicationId: config.publicationId, status: "blocked_missing_credentials", verification });
      } else {
        report.push(await importExternalPublication(config, { client, origin: ORIGIN, verify: async () => verification }));
      }
    } catch (error) {
      report.push({ configPath, status: "failed", error: error instanceof Error ? error.message : "Import failed." });
    }
  }
  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), origin: ORIGIN, results: report }, null, 2));
  if (report.some((item) => item.status === "failed" || item.status === "failed_recoverable_draft" || item.status === "blocked_missing_credentials")) process.exitCode = 1;
}
