import { validateLyciumCourseEntry, type LyciumCourseEntry } from "@lycium/contracts";

type CourseRow = { id: string; title: string; short_description: string; discipline: string | null; academic_level: string | null; status: "draft" | "published" | "archived"; published_version: number | null };
type VersionRow = { course_id: string; version: number; document: LyciumCourseEntry["data"]; validation: Record<string, unknown> };

export type SupabaseCourseRepository = {
  listPublishedCourses(): Promise<LyciumCourseEntry[]>;
  getPublishedCourse(courseId: string): Promise<LyciumCourseEntry | null>;
  listOwnerDrafts(ownerUserId: string, accessToken: string): Promise<LyciumCourseEntry[]>;
  getOwnerDraft(courseId: string, ownerUserId: string, accessToken: string): Promise<LyciumCourseEntry | null>;
  createDraft(course: LyciumCourseEntry, ownerUserId: string, accessToken: string): Promise<LyciumCourseEntry>;
  saveDraft(courseId: string, course: LyciumCourseEntry, ownerUserId: string, accessToken: string): Promise<LyciumCourseEntry>;
};

export function createSupabaseCourseRepository({
  url,
  publishableKey,
  fetcher = fetch,
}: { url: string; publishableKey: string; fetcher?: typeof fetch }): SupabaseCourseRepository {
  const root = url.replace(/\/$/, "");
  if (!/^https:\/\//.test(root) || !publishableKey.trim()) throw new Error("Course repository requires Supabase URL and publishable key.");

  const request = async <T,>(resource: string, init: RequestInit = {}, accessToken?: string): Promise<T> => {
    const response = await fetcher(`${root}/rest/v1/${resource}`, {
      ...init,
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${accessToken ?? publishableKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...init.headers,
      },
    });
    if (!response.ok) throw new Error(`Course persistence request failed (${response.status}): ${resource}`);
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  };
  const assertValid = (entry: LyciumCourseEntry) => {
    const result = validateLyciumCourseEntry(entry, { requireSources: true });
    if (!result.valid) throw new Error(`Course validation failed: ${result.errors.join("; ")}`);
  };
  const toEntry = (row: CourseRow, version: VersionRow, ownerDraft = false): LyciumCourseEntry => ({
    key: ownerDraft ? row.id : `hosted:${row.id}`,
    title: row.title,
    data: version.document,
    source: "remote",
    status: ownerDraft ? "draft" : row.status,
    courseVersion: version.version,
  });
  const readVersion = async (courseId: string, version: number, accessToken?: string) => {
    const rows = await request<VersionRow[]>(`lycium_course_versions?select=course_id,version,document,validation&course_id=eq.${encodeURIComponent(courseId)}&version=eq.${version}`, {}, accessToken);
    return rows[0] ?? null;
  };
  const saveDraftTransaction = async (courseId: string, entry: LyciumCourseEntry, accessToken: string) => {
    assertValid(entry);
    await request<{ course_id: string; version: number; status: "draft" }>("rpc/save_lycium_course_draft", {
      method: "POST",
      body: JSON.stringify({
        p_course_id: courseId,
        p_title: entry.title,
        p_short_description: entry.data.shortDescription ?? "",
        p_discipline: entry.data.department ?? null,
        p_academic_level: entry.data.difficultyLevel ?? null,
        p_document: entry.data,
        p_validation: { valid: true, errors: [], validator: "lycium-course-contract" },
      }),
    }, accessToken);
  };

  return {
    async listPublishedCourses() {
      const rows = await request<CourseRow[]>("lycium_courses?select=id,title,short_description,discipline,academic_level,status,published_version&status=eq.published&order=title.asc");
      const entries = await Promise.all(rows.map(async row => {
        if (!row.published_version) return null;
        const version = await readVersion(row.id, row.published_version);
        return version ? toEntry(row, version) : null;
      }));
      return entries.filter((entry): entry is LyciumCourseEntry => entry !== null);
    },
    async getPublishedCourse(courseId) {
      const rows = await request<CourseRow[]>(`lycium_courses?select=id,title,short_description,discipline,academic_level,status,published_version&id=eq.${encodeURIComponent(courseId)}&status=eq.published`);
      const row = rows[0];
      if (!row?.published_version) return null;
      const version = await readVersion(row.id, row.published_version);
      return version ? toEntry(row, version) : null;
    },
    async listOwnerDrafts(ownerUserId, accessToken) {
      if (!ownerUserId || !accessToken) throw new Error("Listing course drafts requires an authenticated owner.");
      const rows = await request<CourseRow[]>(`lycium_courses?select=id,title,short_description,discipline,academic_level,status,published_version&owner_user_id=eq.${encodeURIComponent(ownerUserId)}&status=in.(draft,published)&order=updated_at.desc`, {}, accessToken);
      const entries = await Promise.all(rows.map(async row => {
        const versions = await request<Array<{ version: number }>>(`lycium_course_versions?select=version&course_id=eq.${encodeURIComponent(row.id)}&order=version.desc&limit=1`, {}, accessToken);
        const latest = versions[0];
        if (!latest || (row.status === "published" && latest.version <= (row.published_version ?? 0))) return null;
        const version = await readVersion(row.id, latest.version, accessToken);
        return version ? toEntry(row, version, true) : null;
      }));
      return entries.filter((entry): entry is LyciumCourseEntry => entry !== null);
    },
    async getOwnerDraft(courseId, ownerUserId, accessToken) {
      if (!ownerUserId || !accessToken) throw new Error("Retrieving a course draft requires an authenticated owner.");
      const rows = await request<CourseRow[]>(`lycium_courses?select=id,title,short_description,discipline,academic_level,status,published_version&id=eq.${encodeURIComponent(courseId)}&owner_user_id=eq.${encodeURIComponent(ownerUserId)}&status=in.(draft,published)`, {}, accessToken);
      const row = rows[0];
      if (!row) return null;
      const versions = await request<Array<{ version: number }>>(`lycium_course_versions?select=version&course_id=eq.${encodeURIComponent(row.id)}&order=version.desc&limit=1`, {}, accessToken);
      const latest = versions[0];
      if (!latest || (row.status === "published" && latest.version <= (row.published_version ?? 0))) return null;
      const version = await readVersion(row.id, latest.version, accessToken);
      return version ? toEntry(row, version, true) : null;
    },
    async createDraft(entry, ownerUserId, accessToken) {
      if (!ownerUserId || !accessToken) throw new Error("Creating a course draft requires an authenticated owner.");
      assertValid(entry);
      await saveDraftTransaction(entry.key, entry, accessToken);
      return { ...entry, source: "remote", status: "draft" };
    },
    async saveDraft(courseId, entry, ownerUserId, accessToken) {
      if (!ownerUserId || !accessToken) throw new Error("Saving a course draft requires an authenticated owner.");
      await saveDraftTransaction(courseId, entry, accessToken);
      return { ...entry, source: "remote", status: "draft" };
    },
  };
}

export const hostedSupabaseCourseRepository =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createSupabaseCourseRepository({
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      })
    : null;
