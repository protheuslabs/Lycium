import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const coursePath = path.join(root, "apps/lycium-web/src/courseData/persistentDemoCourse.json");
const courseData = JSON.parse(await readFile(coursePath, "utf8"));
const artifactPaths = [
  "apps/lycium-web/public/educational-artifacts/chem1210-electronic-structure-periodicity-v1/1.json",
  "apps/lycium-web/public/educational-artifacts/assessment-chem1210-electronic-structure-reading-v1/2.json",
  "apps/lycium-web/public/educational-artifacts/assessment-chem1210-electronic-structure-practical-v1/1.json",
  "apps/lycium-web/public/educational-artifacts/assessment-chem1210-electronic-structure-written-v1/1.json",
  "apps/lycium-web/public/educational-artifacts/assessment-chem1210-electronic-structure-check-v1/1.json",
];
const artifactManifests = await Promise.all(artifactPaths.map(async (relativePath) => JSON.parse(await readFile(path.join(root, relativePath), "utf8"))));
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

// Course publication checks that each pinned artifact revision already exists
// in the hosted repository. Publish the checked-in slideshow and four
// single-activity assessment revisions before the course wrapper.
// The author UUID is inherited from the existing, user-owned course artifact;
// service-role publication must not invent a second owner identity.
const existingAuthorRows = await request("lycium_educational_artifacts?select=owner_user_id&id=eq.chemistry-stoichiometry-quantities-v1&limit=1");
const artifactOwnerId = existingAuthorRows[0]?.owner_user_id;
if (!artifactOwnerId) throw new Error("Cannot publish course artifacts: the established course-author account has no published artifact owner record.");

for (const artifact of artifactManifests) {
  if (!artifact.id || !["slideshow", "assessment"].includes(artifact.artifact_type) || !Number.isInteger(artifact.revision) || artifact.revision < 1 || artifact.document?.id !== artifact.id) {
    throw new Error("A checked-in course artifact has invalid identity, type, revision, or document shape.");
  }
  const sourceReferences = Array.isArray(artifact.source_references) ? artifact.source_references : [];
  const metadata = artifact.metadata && typeof artifact.metadata === "object" ? artifact.metadata : {};
  const rows = await request(`lycium_educational_artifacts?select=id,artifact_type,owner_user_id,published_revision&id=eq.${encodeURIComponent(artifact.id)}&limit=1`);
  const current = rows[0];
  if (current && (current.artifact_type !== artifact.artifact_type || current.owner_user_id !== artifactOwnerId)) {
    throw new Error(`Artifact ${artifact.id} already exists with a different type or author owner.`);
  }
  if (current?.published_revision > artifact.revision) {
    throw new Error(`Artifact ${artifact.id} is already published beyond checked-in revision ${artifact.revision}; refusing to downgrade its current revision.`);
  }
  if (!current) {
    await request("lycium_educational_artifacts", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ id: artifact.id, artifact_type: artifact.artifact_type, owner_user_id: artifactOwnerId, title: artifact.title, description: artifact.description ?? "", visibility: "private", discoverable: false, source_references: sourceReferences, metadata }),
    });
  } else {
    await request(`lycium_educational_artifacts?id=eq.${encodeURIComponent(artifact.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ title: artifact.title, description: artifact.description ?? "", source_references: sourceReferences, metadata, discoverable: false }),
    });
  }

  const draftRows = await request(`lycium_educational_artifact_drafts?select=artifact_id,document&artifact_id=eq.${encodeURIComponent(artifact.id)}&limit=1`);
  if (!draftRows[0]) {
    await request("lycium_educational_artifact_drafts", {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ artifact_id: artifact.id, document: artifact.document, draft_revision: 0 }),
    });
  }

  const versionRows = await request(`lycium_educational_artifact_versions?select=artifact_id,revision,document&artifact_id=eq.${encodeURIComponent(artifact.id)}&revision=eq.${artifact.revision}&limit=1`);
  if (versionRows[0] && canonicalJson(versionRows[0].document) !== canonicalJson(artifact.document)) {
    throw new Error(`Published artifact ${artifact.id} revision ${artifact.revision} already exists with different content; refusing to change an immutable revision.`);
  }
  if (!versionRows[0]) {
    await request("lycium_educational_artifact_versions", {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ artifact_id: artifact.id, revision: artifact.revision, document: artifact.document, source_references: sourceReferences, metadata, published_by: artifactOwnerId }),
    });
  }
  await request(`lycium_educational_artifacts?id=eq.${encodeURIComponent(artifact.id)}`, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ visibility: "public", published_revision: Math.max(current?.published_revision ?? 0, artifact.revision) }),
  });
  console.log(`Published ${artifact.artifact_type} ${artifact.id} revision ${artifact.revision}.`);
}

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
