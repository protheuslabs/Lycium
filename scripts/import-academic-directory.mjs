import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { groupJsonRowsByShape } from "./lib/group-json-rows-by-shape.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const seedPath = path.join(root, "supabase/seed/academic-directory-utah-chemistry-2026.json");
const seed = JSON.parse(await readFile(seedPath, "utf8"));
const projectUrl = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const apply = process.argv.includes("--apply");

function validateSeed(data) {
  const errors = [];
  if (data.format !== "lycium-academic-directory-seed-v1") errors.push("Unsupported seed format.");
  for (const [key, rows] of Object.entries({ sourceRecords: data.sourceRecords, institutions: data.institutions, departments: data.departments, catalogs: data.catalogs, courses: data.courses, courseEvidence: data.courseEvidence })) {
    if (!Array.isArray(rows)) { errors.push(`${key} must be an array.`); continue; }
    const ids = new Set();
    for (const row of rows) {
      if (!row || typeof row.id !== "string" || !row.id.trim()) { errors.push(`${key} contains a record without an ID.`); continue; }
      if (ids.has(row.id)) errors.push(`${key} has a duplicate ID: ${row.id}`);
      ids.add(row.id);
    }
  }
  const sourceIds = new Set(data.sourceRecords.map(row => row.id));
  const institutionIds = new Set(data.institutions.map(row => row.id));
  const departmentIds = new Set(data.departments.map(row => row.id));
  const catalogIds = new Set(data.catalogs.map(row => row.id));
  const courseIds = new Set(data.courses.map(row => row.id));
  for (const row of data.sourceRecords) if (!/^https:\/\//.test(row.source_url)) errors.push(`Source ${row.id} has no HTTPS provenance URL.`);
  for (const key of ["institutions", "departments", "catalogs", "courses", "courseEvidence"]) {
    for (const row of data[key]) if (row.status !== "published") errors.push(`${key} record ${row.id} must be explicitly approved as published before import.`);
  }
  for (const row of data.institutions) if (!sourceIds.has(row.source_record_id)) errors.push(`Institution ${row.id} references missing source ${row.source_record_id}.`);
  for (const row of data.departments) if (!institutionIds.has(row.institution_id) || !sourceIds.has(row.source_record_id)) errors.push(`Department ${row.id} has an unresolved institution or source.`);
  for (const row of data.catalogs) if (!institutionIds.has(row.institution_id) || !departmentIds.has(row.department_id) || !sourceIds.has(row.source_record_id)) errors.push(`Catalog ${row.id} has an unresolved relation.`);
  for (const row of data.courses) if (!catalogIds.has(row.catalog_id) || !sourceIds.has(row.source_record_id) || !row.course_url?.startsWith("https://")) errors.push(`Course ${row.id} has an unresolved catalog/source or official URL.`);
  for (const row of data.courseEvidence) if (!courseIds.has(row.catalog_course_id) || !sourceIds.has(row.source_record_id)) errors.push(`Curriculum evidence ${row.id} has an unresolved course/source.`);
  return errors;
}

const errors = validateSeed(seed);
if (errors.length) {
  console.error("Academic Directory seed rejected:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const batches = [
  ["source_records", seed.sourceRecords],
  ["academic_institutions", seed.institutions],
  ["academic_departments", seed.departments],
  ["academic_catalogs", seed.catalogs],
  ["academic_catalog_courses", seed.courses],
  ["academic_course_evidence", seed.courseEvidence],
];
console.log(`Validated ${batches.reduce((n, [, rows]) => n + rows.length, 0)} source-backed directory records across ${batches.length} tables.`);
if (!apply) {
  console.log("Dry run only. Set SUPABASE_URL and SUPABASE_SECRET_KEY, then pass --apply to upsert the records.");
  process.exit(0);
}
if (!/^https:\/\//.test(projectUrl) || !secret) throw new Error("Applying requires SUPABASE_URL and SUPABASE_SECRET_KEY.");

async function request(table, options = {}) {
  const response = await fetch(`${projectUrl}/rest/v1/${table}`, {
    ...options,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) throw new Error(`${table} request failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  return response;
}

// Preflight every destination before any write, so a pending migration cannot leave a partial seed.
for (const [table] of batches) await request(`${table}?select=id&limit=0`);
for (const [table, rows] of batches) {
  for (const shapeGroup of groupJsonRowsByShape(rows)) {
    for (let offset = 0; offset < shapeGroup.length; offset += 100) {
      const chunk = shapeGroup.slice(offset, offset + 100);
      await request(`${table}?on_conflict=id`, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(chunk),
      });
    }
  }
  console.log(`Upserted ${rows.length} ${table} rows.`);
}
console.log("Academic Directory import completed. Repeat runs use stable IDs and merge on ID.");
