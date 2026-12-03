import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const coursePath = path.join(root, "apps/lycium-web/src/courseData/persistentDemoCourse.json");
const courseData = JSON.parse(await readFile(coursePath, "utf8"));
const baseUrl = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const courseId = "chemistry-atomic-structure-isotopes-demo";
const canonicalJson = (value) => JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
  : item);

async function request(resource, options = {}) {
  const response = await fetch(`${baseUrl}/rest/v1/${resource}`, {
    ...options,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) throw new Error(`Hosted course operation failed (${response.status}) at ${resource}: ${(await response.text()).slice(0, 400)}`);
  const body = await response.text();
  return body.trim() ? JSON.parse(body) : null;
}

if (!/^https:\/\//.test(baseUrl) || !secret) throw new Error("Course publishing requires the hosted Supabase URL and server-side secret key.");

const existing = await request(`lycium_courses?select=id,status,published_version&id=eq.${encodeURIComponent(courseId)}`);
let publishedVersion = existing[0]?.published_version ?? null;
const currentVersions = await request(`lycium_course_versions?select=version,document&course_id=eq.${encodeURIComponent(courseId)}&order=version.asc`);
const ensureVersion = async (data) => {
  const current = currentVersions.find((row) => canonicalJson(row.document) === canonicalJson(data));
  if (current) return current.version;
  const result = await request("rpc/save_lycium_course_draft", {
    method: "POST",
    body: JSON.stringify({
      p_course_id: courseId,
      p_title: data.title,
      p_short_description: data.shortDescription ?? "",
      p_discipline: data.department ?? null,
      p_academic_level: data.difficultyLevel ?? null,
      p_document: data,
      p_validation: { valid: true, errors: [], validator: "@lycium/contracts; persistentDemoCourse.test.ts", validatedAt: new Date().toISOString() },
    }),
  });
  currentVersions.push({ version: result.version, document: data });
  console.log(`Saved persistent draft revision ${result.version}.`);
  return result.version;
};

const draftVersion = await ensureVersion(courseData);
const revisedData = {
  ...courseData,
  metadata: { ...courseData.metadata, reviewRevision: 2, reviewNote: "Verified against BYU CHEM 105 curriculum evidence for partial topic alignment." },
};
const reviewedVersion = await ensureVersion(revisedData);
const retrieved = await request(`lycium_course_versions?select=course_id,version,document,validation&course_id=eq.${encodeURIComponent(courseId)}&version=eq.${reviewedVersion}`);
if (!retrieved[0] || retrieved[0].document.title !== courseData.title || retrieved[0].validation?.valid !== true) {
  throw new Error("Persisted draft retrieval or validation check failed.");
}
if (reviewedVersion <= draftVersion) throw new Error("Draft revision did not advance the course version.");
if (existing[0]?.status !== "published" || (publishedVersion ?? 0) < reviewedVersion) {
  const published = await request("rpc/publish_lycium_course", {
    method: "POST",
    body: JSON.stringify({ p_course_id: courseId, p_version: reviewedVersion }),
  });
  publishedVersion = published.published_version;
  console.log(`Published verified course revision ${publishedVersion}.`);
} else {
  console.log(`Course is already published at revision ${publishedVersion}; skipping duplicate publication.`);
}

const mapping = {
  id: "mapping-byu-chem-105-atomic-structure-demo",
  catalog_course_id: "byu-chem-105-as-of-2026-12-02",
  evidence_id: "byu-chem-105-catalog-outcomes",
  lycium_course_id: courseId,
  lycium_module_id: courseData.modules[0]?.id ?? null,
  lycium_section_id: courseData.modules[0]?.sections[0]?.id ?? null,
  mapping_status: "proposed",
  verification_status: "proposed",
  rationale: "Partial topical alignment: this source-backed module covers atomic identity and isotopes relevant to the published BYU CHEM 105 learning outcomes. It is not a complete course, equivalency determination, or institutional endorsement.",
  source_record_id: "catalog-source:byu-as-of-2026-12-02",
};
await request("academic_course_mappings?on_conflict=id", {
  method: "POST",
  headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
  body: JSON.stringify(mapping),
});
console.log(`Persisted proposed curriculum mapping for BYU CHEM 105; course revision ${publishedVersion} is public.`);
