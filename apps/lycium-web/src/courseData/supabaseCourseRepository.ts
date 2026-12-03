import { validateLyciumCourseEntry, type LyciumCourseEntry } from "@lycium/contracts";

type CourseRow = { id: string; title: string; short_description: string; discipline: string | null; academic_level: string | null; status: "draft" | "published" | "archived"; published_version: number | null };
type VersionRow = { course_id: string; version: number; document: LyciumCourseEntry["data"]; validation: Record<string, unknown> };

export type SupabaseCourseRepository = {
  listPublishedCourses(): Promise<LyciumCourseEntry[]>;
  getPublishedCourse(courseId: string): Promise<LyciumCourseEntry | null>;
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
  const toEntry = (row: CourseRow, version: VersionRow): LyciumCourseEntry => ({
    key: `hosted:${row.id}`,
    title: row.title,
    data: version.document,
    source: "remote",
    status: row.status,
  });
  const readVersion = async (courseId: string, version: number, accessToken?: string) => {
    const rows = await request<VersionRow[]>(`lycium_course_versions?select=course_id,version,document,validation&course_id=eq.${encodeURIComponent(courseId)}&version=eq.${version}`, {}, accessToken);
    return rows[0] ?? null;
  };
  const insertVersion = async (courseId: string, version: number, entry: LyciumCourseEntry, accessToken: string, userId: string) => {
    assertValid(entry);
    await request<VersionRow[]>("lycium_course_versions", {
      method: "POST",
      body: JSON.stringify({ course_id: courseId, version, document: entry.data, validation: { valid: true, validator: "lycium-course-contract" }, created_by: userId }),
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
    async createDraft(entry, ownerUserId, accessToken) {
      if (!ownerUserId || !accessToken) throw new Error("Creating a course draft requires an authenticated owner.");
      assertValid(entry);
      const rows = await request<CourseRow[]>("lycium_courses", {
        method: "POST",
        body: JSON.stringify({ id: entry.key, title: entry.title, short_description: entry.data.shortDescription ?? "", discipline: entry.data.department ?? null, academic_level: entry.data.difficultyLevel ?? null, owner_user_id: ownerUserId, status: "draft", published_version: null }),
      }, accessToken);
      const row = rows[0];
      if (!row) throw new Error("Course draft was not returned after creation.");
      await insertVersion(row.id, 1, entry, accessToken, ownerUserId);
      return { ...entry, source: "remote", status: "draft" };
    },
    async saveDraft(courseId, entry, ownerUserId, accessToken) {
      if (!accessToken) throw new Error("Saving a course draft requires authentication.");
      assertValid(entry);
      const rows = await request<CourseRow[]>(`lycium_courses?select=id,title,short_description,discipline,academic_level,status,published_version&id=eq.${encodeURIComponent(courseId)}&status=eq.draft`, {}, accessToken);
      const row = rows[0];
      if (!row) throw new Error("Editable draft was not found or the current user does not own it.");
      const versions = await request<Array<{ version: number }>>(`lycium_course_versions?select=version&course_id=eq.${encodeURIComponent(courseId)}&order=version.desc&limit=1`, {}, accessToken);
      await insertVersion(courseId, (versions[0]?.version ?? 0) + 1, entry, accessToken, ownerUserId);
      await request<CourseRow[]>(`lycium_courses?id=eq.${encodeURIComponent(courseId)}&status=eq.draft`, {
        method: "PATCH",
        body: JSON.stringify({ title: entry.title, short_description: entry.data.shortDescription ?? "", discipline: entry.data.department ?? null, academic_level: entry.data.difficultyLevel ?? null }),
      }, accessToken);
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
