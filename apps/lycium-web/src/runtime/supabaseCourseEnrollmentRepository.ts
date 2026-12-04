export type LyciumCourseEnrollment = {
  user_id: string;
  course_id: string;
  status: "active" | "completed" | "withdrawn";
  enrolled_at: string;
  created_at: string;
  updated_at: string;
};

export type SupabaseCourseEnrollmentRepository = {
  listMine(accessToken: string): Promise<LyciumCourseEnrollment[]>;
  enroll(courseId: string, accessToken: string): Promise<LyciumCourseEnrollment>;
  updateStatus(courseId: string, status: LyciumCourseEnrollment["status"], accessToken: string): Promise<LyciumCourseEnrollment>;
};

export function createSupabaseCourseEnrollmentRepository({
  url,
  publishableKey,
  fetcher = fetch,
}: { url: string; publishableKey: string; fetcher?: typeof fetch }): SupabaseCourseEnrollmentRepository {
  const root = url.replace(/\/$/, "");
  if (!/^https:\/\//.test(root) || !publishableKey.trim()) throw new Error("Enrollment repository requires Supabase URL and publishable key.");

  const request = async <T,>(resource: string, init: RequestInit, accessToken: string): Promise<T> => {
    if (!accessToken.trim()) throw new Error("Course enrollment requires an authenticated account.");
    const response = await fetcher(`${root}/rest/v1/${resource}`, {
      ...init,
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Course enrollment request failed (${response.status})${detail ? `: ${detail}` : ""}`);
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  };

  const getEnrollment = async (courseId: string, accessToken: string) => {
    const rows = await request<LyciumCourseEnrollment[]>(
      `lycium_course_enrollments?select=user_id,course_id,status,enrolled_at,created_at,updated_at&course_id=eq.${encodeURIComponent(courseId)}&limit=1`,
      { method: "GET" }, accessToken,
    );
    if (!rows[0]) throw new Error("Enrollment was not returned by the database.");
    return rows[0];
  };
  const updateEnrollmentStatus = async (courseId: string, status: LyciumCourseEnrollment["status"], accessToken: string) => {
    const rows = await request<LyciumCourseEnrollment[]>(
      `lycium_course_enrollments?course_id=eq.${encodeURIComponent(courseId)}&select=user_id,course_id,status,enrolled_at,created_at,updated_at`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status }),
      }, accessToken,
    );
    if (!rows[0]) throw new Error("Enrollment could not be updated for this account.");
    return rows[0];
  };

  return {
    async listMine(accessToken) {
      return request<LyciumCourseEnrollment[]>(
        "lycium_course_enrollments?select=user_id,course_id,status,enrolled_at,created_at,updated_at&order=updated_at.desc",
        { method: "GET" }, accessToken,
      );
    },
    async enroll(courseId, accessToken) {
      if (!courseId.trim()) throw new Error("A persistent Lycium course ID is required.");
      const rows = await request<LyciumCourseEnrollment[]>(
        "lycium_course_enrollments?on_conflict=user_id,course_id",
        {
          method: "POST",
          headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
          body: JSON.stringify({ course_id: courseId }),
        }, accessToken,
      );
      const existing = rows[0] ?? await getEnrollment(courseId, accessToken);
      if (existing.status === "withdrawn") return updateEnrollmentStatus(courseId, "active", accessToken);
      return existing;
    },
    updateStatus: updateEnrollmentStatus,
  };
}

export const hostedSupabaseCourseEnrollmentRepository =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createSupabaseCourseEnrollmentRepository({
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      })
    : null;
