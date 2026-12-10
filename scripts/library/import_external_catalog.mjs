#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { verifyExternalPdfUrl } from "./verify_external_pdf.mjs";

function parseArgs(argv) {
  const args = { dryRun: false, approve: false, configs: [] };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--approve") args.approve = true;
    else if (a === "--config" && argv[i + 1]) args.configs.push(argv[++i]);
  }
  return args;
}

function validateConfig(raw) {
  const required = ["publicationId", "title", "authors", "publisher", "subjects", "sourceUrl", "license", "edition"];
  for (const key of required) {
    if (!raw[key]) throw new Error(`Missing required field: ${key}`);
  }
  if (!raw.edition?.id || !raw.edition?.externalUrl) {
    throw new Error("Missing edition.id or edition.externalUrl");
  }
  return raw;
}

const args = parseArgs(process.argv);
if (args.configs.length === 0) {
  console.error("Usage: node scripts/library/import_external_catalog.mjs --config <file.json> [--dry-run] [--approve]");
  process.exit(1);
}

const report = [];
for (const path of args.configs) {
  const cfg = validateConfig(JSON.parse(readFileSync(path, "utf8")));
  const verification = await verifyExternalPdfUrl(cfg.edition.externalUrl);
  const readable = verification.classification === "external_range" || verification.classification === "external_full";

  if (!readable) {
    report.push({ publicationId: cfg.publicationId, status: "skipped", verification });
    continue;
  }

  if (args.dryRun || !args.approve) {
    report.push({
      publicationId: cfg.publicationId,
      status: args.dryRun ? "dry_run_ok" : "pending_approval",
      verification,
    });
    continue;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    report.push({
      publicationId: cfg.publicationId,
      status: "blocked_missing_credentials",
      verification,
    });
    continue;
  }

  // Upsert metadata-only records via Supabase REST API (no PDF binary upload)
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  };

  await fetch(`${supabaseUrl}/rest/v1/library_publications`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: cfg.publicationId,
      title: cfg.title,
      subtitle: cfg.subtitle ?? null,
      authors: cfg.authors,
      publisher: cfg.publisher,
      subjects: cfg.subjects,
      tags: cfg.tags ?? [],
      source_url: cfg.sourceUrl,
      license_name: cfg.license.name,
      license_url: cfg.license.url,
      license_attribution: cfg.license.attribution,
    }),
  });

  await fetch(`${supabaseUrl}/rest/v1/library_editions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: cfg.edition.id,
      publication_id: cfg.publicationId,
      version: cfg.edition.version,
      published_at: cfg.edition.publishedAt ?? null,
      language: cfg.edition.language ?? "en",
      source_url: cfg.sourceUrl,
    }),
  });

  await fetch(`${supabaseUrl}/rest/v1/library_assets`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: `${cfg.edition.id}-original`,
      edition_id: cfg.edition.id,
      asset_kind: "original_document",
      external_url: cfg.edition.externalUrl,
      media_type: "application/pdf",
      file_size_bytes: verification.totalBytes ?? cfg.edition.fileSizeBytes ?? null,
      license: cfg.license.name,
      access_level: "public",
    }),
  });

  report.push({ publicationId: cfg.publicationId, status: "imported", verification });
}

console.log(JSON.stringify({ importedAt: new Date().toISOString(), results: report }, null, 2));
