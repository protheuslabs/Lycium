import type { CourseProgressRecord } from "../courseTypes";

export type HostedCourseProgress = CourseProgressRecord & {
  completionState: "in_progress" | "completed";
  updatedAt: string;
};

export type HostedAssessmentAttempt = {
  id: string;
  course_id: string | null;
  course_version: number | null;
  assessment_id?: string | null;
  assessment_revision?: number | null;
  activity_id: string;
  attempt_number: number;
  score: number;
  max_score: number;
  score_percent: number;
  result_kind: "self_study";
  response: Record<string, unknown>;
  submitted_at: string;
};

export type SupabaseLearnerRecordsRepository = {
  loadProgress(courseId: string, accessToken: string): Promise<HostedCourseProgress | null>;
  saveProgress(courseId: string, progress: CourseProgressRecord, completionState: HostedCourseProgress["completionState"], accessToken: string): Promise<void>;
  listAssessmentAttempts(courseId: string, courseVersion: number, activityId: string, accessToken: string): Promise<HostedAssessmentAttempt[]>;
  saveAssessmentAttempt(attempt: Omit<HostedAssessmentAttempt, "result_kind">, accessToken: string): Promise<void>;
  listStandaloneAssessmentAttempts(assessmentId: string, revision: number, activityId: string, accessToken: string): Promise<HostedAssessmentAttempt[]>;
  saveStandaloneAssessmentAttempt(attempt: Omit<HostedAssessmentAttempt, "result_kind" | "course_id" | "course_version"> & { assessment_id: string; assessment_revision: number }, accessToken: string): Promise<void>;
  loadLatestPracticeSession(accessToken: string): Promise<{ id: string; session_data: unknown; updated_at: string } | null>;
  savePracticeSession(id: string, session: Record<string, unknown>, completedCount: number, attemptCount: number, finished: boolean, accessToken: string): Promise<void>;
};

export function createSupabaseLearnerRecordsRepository({
  url,
  publishableKey,
  fetcher = fetch,
}: { url: string; publishableKey: string; fetcher?: typeof fetch }): SupabaseLearnerRecordsRepository {
  const root = url.replace(/\/$/, "");
  if (!/^https:\/\//.test(root) || !publishableKey.trim()) throw new Error("Learner records require Supabase URL and publishable key.");

  const request = async <T,>(resource: string, init: RequestInit, accessToken: string): Promise<T> => {
    if (!accessToken.trim()) throw new Error("Saving learner records requires an authenticated account.");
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
      throw new Error(`Learner record request failed (${response.status})${detail ? `: ${detail}` : ""}`);
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  };

  return {
    async loadProgress(courseId, accessToken) {
      const rows = await request<Array<{
        completed_section_ids: string[];
        section_statuses: Record<string, CourseProgressRecord["sectionStatuses"][string]>;
        last_visited_section_id: string | null;
        completion_state: HostedCourseProgress["completionState"];
        updated_at: string;
      }>>(`lycium_course_learning_progress?select=completed_section_ids,section_statuses,last_visited_section_id,completion_state,updated_at&course_id=eq.${encodeURIComponent(courseId)}&limit=1`, { method: "GET" }, accessToken);
      const row = rows[0];
      return row ? {
        completedSectionIds: row.completed_section_ids,
        sectionStatuses: row.section_statuses,
        lastVisitedSectionId: row.last_visited_section_id,
        completionState: row.completion_state,
        updatedAt: row.updated_at,
      } : null;
    },
    async saveProgress(courseId, progress, completionState, accessToken) {
      await request("lycium_course_learning_progress?on_conflict=user_id,course_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          course_id: courseId,
          completed_section_ids: progress.completedSectionIds,
          section_statuses: progress.sectionStatuses,
          last_visited_section_id: progress.lastVisitedSectionId ?? null,
          completion_state: completionState,
        }),
      }, accessToken);
    },
    async listAssessmentAttempts(courseId, courseVersion, activityId, accessToken) {
      return request<HostedAssessmentAttempt[]>(
        `lycium_assessment_attempts?select=id,course_id,course_version,activity_id,attempt_number,score,max_score,score_percent,result_kind,response,submitted_at&course_id=eq.${encodeURIComponent(courseId)}&course_version=eq.${courseVersion}&activity_id=eq.${encodeURIComponent(activityId)}&order=submitted_at.asc`,
        { method: "GET" }, accessToken,
      );
    },
    async saveAssessmentAttempt(attempt, accessToken) {
      await request("lycium_assessment_attempts", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({ ...attempt, result_kind: "self_study" }),
      }, accessToken);
    },
    async listStandaloneAssessmentAttempts(assessmentId, revision, activityId, accessToken) {
      return request<HostedAssessmentAttempt[]>(
        `lycium_assessment_attempts?select=id,assessment_id,assessment_revision,activity_id,attempt_number,score,max_score,score_percent,result_kind,response,submitted_at&assessment_id=eq.${encodeURIComponent(assessmentId)}&assessment_revision=eq.${revision}&activity_id=eq.${encodeURIComponent(activityId)}&order=submitted_at.asc`,
        { method: "GET" }, accessToken,
      );
    },
    async saveStandaloneAssessmentAttempt(attempt, accessToken) {
      await request("lycium_assessment_attempts?on_conflict=user_id,assessment_id,assessment_revision,activity_id,attempt_number", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({ ...attempt, course_id: null, course_version: null, result_kind: "self_study" }),
      }, accessToken);
    },
    async loadLatestPracticeSession(accessToken) {
      const rows = await request<Array<{ id: string; session_data: unknown; updated_at: string }>>(
        "lycium_practice_sessions?select=id,session_data,updated_at&order=updated_at.desc&limit=1",
        { method: "GET" }, accessToken,
      );
      return rows[0] ?? null;
    },
    async savePracticeSession(id, session, completedCount, attemptCount, finished, accessToken) {
      await request("lycium_practice_sessions?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          id,
          session_data: session,
          completed_count: completedCount,
          attempt_count: attemptCount,
          finished,
        }),
      }, accessToken);
    },
  };
}

export const hostedSupabaseLearnerRecordsRepository =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createSupabaseLearnerRecordsRepository({
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      })
    : null;
