import { readFile } from "node:fs/promises";
import path from "node:path";

const root = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const courseId = "chemistry-atomic-structure-isotopes-demo";
if (!root.startsWith("https://") || !key) throw new Error("Verification requires the public Supabase URL and publishable key.");
const seed = JSON.parse(await readFile(path.join(process.cwd(), "supabase/seed/academic-directory-utah-chemistry-2026.json"), "utf8"));

async function publicGet(resource) {
  const response = await fetch(`${root}/rest/v1/${resource}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!response.ok) throw new Error(`Anonymous verification failed (${response.status}) for ${resource}.`);
  return response.json();
}

const [institutions, catalogs, catalogCourses, evidence, courseRows, mappings] = await Promise.all([
  publicGet("academic_institutions?select=id,name&status=eq.published&order=id"),
  publicGet("academic_catalogs?select=id&status=eq.published"),
  publicGet("academic_catalog_courses?select=id&status=eq.published"),
  publicGet("academic_course_evidence?select=id,catalog_course_id,verification_status&status=eq.published"),
  publicGet(`lycium_courses?select=id,title,status,published_version&id=eq.${encodeURIComponent(courseId)}&status=eq.published`),
  publicGet(`academic_course_mappings?select=id,catalog_course_id,lycium_course_id,mapping_status,verification_status&id=eq.mapping-byu-chem-105-atomic-structure-demo`),
]);
for (const [label, actual, expected] of [
  ["institutions", institutions, seed.institutions],
  ["catalogs", catalogs, seed.catalogs],
  ["courses", catalogCourses, seed.courses],
  ["evidence", evidence, seed.courseEvidence],
]) {
  const actualIds = new Set(actual.map(row => row.id));
  const missing = expected.map(row => row.id).filter(id => !actualIds.has(id));
  if (missing.length) throw new Error(`Hosted Academic Directory is missing seeded ${label}: ${missing.join(", ")}.`);
}
const utahEvidence = evidence.find(row => row.id === "utah-chem-1210-catalog-description-2026-2027");
if (utahEvidence?.catalog_course_id !== "utah-chem-1210-2026-2027" || utahEvidence.verification_status !== "verified") {
  throw new Error("Verified University of Utah CHEM 1210 catalog evidence is not publicly readable.");
}
const published = courseRows[0];
if (!published?.published_version) throw new Error("The demonstration course is not anonymously visible as published.");
const [versionRows, privateDraftRows, historicalVersionRows] = await Promise.all([
  publicGet(`lycium_course_versions?select=course_id,version,document,validation&course_id=eq.${encodeURIComponent(courseId)}&version=eq.${published.published_version}`),
  publicGet(`lycium_courses?select=id&id=eq.${encodeURIComponent(courseId)}&status=eq.draft`),
  publicGet(`lycium_course_versions?select=course_id,version&course_id=eq.${encodeURIComponent(courseId)}&version=lt.${published.published_version}`),
]);
const version = versionRows[0];
if (!version || version.validation?.valid !== true || !version.document?.modules?.length || privateDraftRows.length || historicalVersionRows.length) {
  throw new Error("Published-version retrieval or draft privacy verification failed.");
}
const mapping = mappings[0];
if (!mapping || mapping.catalog_course_id !== "byu-chem-105-as-of-2026-12-02" || mapping.lycium_course_id !== courseId || mapping.mapping_status !== "proposed") {
  throw new Error("The proposed BYU CHEM 105 curriculum mapping is not publicly readable.");
}
const librarySource = version.document.sourceRecords?.find(source => source.publicationId === "louis-general-chemistry-science-majors");
if (!librarySource?.url?.includes("/Lycium/library/?book=louis-general-chemistry-science-majors") || !librarySource.editionId || !librarySource.sectionId) {
  throw new Error("The course's current LOUIS Library source citation or stable edition/section references did not survive persistence.");
}

const denied = await fetch(`${root}/rest/v1/rpc/publish_lycium_course`, {
  method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ p_course_id: courseId, p_version: published.published_version }),
});
if (denied.ok) throw new Error("Anonymous publishing was unexpectedly allowed.");
const deniedWrite = await fetch(`${root}/rest/v1/academic_institutions?id=eq.university-of-utah`, {
  method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
  body: JSON.stringify({ name: "University of Utah" }),
});
if (deniedWrite.ok) throw new Error("Anonymous catalog writes were unexpectedly allowed.");

console.log(JSON.stringify({ institutions: institutions.length, catalogs: catalogs.length, courses: catalogCourses.length, evidence: evidence.length, publishedCourseId: courseId, publishedVersion: published.published_version, mappingId: mapping.id, anonymousDraftReadCount: privateDraftRows.length, unpublishedRevisionReadCount: historicalVersionRows.length, anonymousPublishDenied: true, anonymousWriteDenied: true, libraryCitation: librarySource.url }, null, 2));
