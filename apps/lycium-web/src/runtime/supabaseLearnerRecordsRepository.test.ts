import { describe, expect, it, vi } from "vitest";
import { createSupabaseLearnerRecordsRepository } from "./supabaseLearnerRecordsRepository";

function response(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Supabase learner records", () => {
  it("restores and upserts progress using the authenticated session, without a client learner id", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return calls.length === 1
        ? response([{ completed_section_ids: ["section-1"], section_statuses: { "section-1": "completed" }, last_visited_section_id: "section-2", completion_state: "in_progress", updated_at: "2026-12-04T00:00:00Z" }])
        : response(null, 204);
    });
    const repository = createSupabaseLearnerRecordsRepository({ url: "https://project.supabase.co", publishableKey: "publishable", fetcher });
    const restored = await repository.loadProgress("course-1", "access-token");
    expect(restored).toMatchObject({ completedSectionIds: ["section-1"], lastVisitedSectionId: "section-2" });
    await repository.saveProgress("course-1", {
      completedSectionIds: ["section-1"], sectionStatuses: { "section-1": "completed" }, lastVisitedSectionId: "section-2",
    }, "in_progress", "access-token");
    expect(calls[0]?.init?.headers).toMatchObject({ Authorization: "Bearer access-token" });
    expect(String(calls[1]?.url)).toContain("on_conflict=user_id,course_id");
    expect(JSON.parse(String(calls[1]?.init?.body))).toMatchObject({ course_id: "course-1", last_visited_section_id: "section-2" });
    expect(JSON.stringify(calls)).not.toContain("learner_id");
  });

  it("stores immutable versioned self-study attempts with an idempotency key", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return response(null, 204);
    });
    const repository = createSupabaseLearnerRecordsRepository({ url: "https://project.supabase.co", publishableKey: "publishable", fetcher });
    await repository.saveAssessmentAttempt({
      id: "attempt-uuid", course_id: "course-1", course_version: 4, activity_id: "quiz-1", attempt_number: 2,
      score: 3, max_score: 5, score_percent: 60,
      response: { attemptId: "attempt-uuid", attemptNumber: 2, elapsedSeconds: 10, scorePercentage: 60, submittedAt: "2026-12-04T00:00:00Z" },
      submitted_at: "2026-12-04T00:00:00Z",
    }, "access-token");
    const init = calls[0]?.init as RequestInit;
    expect(init.headers).toMatchObject({ Prefer: "resolution=ignore-duplicates,return=minimal" });
    expect(JSON.parse(String(init.body))).toMatchObject({ id: "attempt-uuid", course_version: 4, result_kind: "self_study" });
  });

  it("stores standalone assessment attempts by artifact revision without course identity", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { calls.push({ url: String(input), init }); return calls.length === 1 ? response(null, 204) : response([]); });
    const repository = createSupabaseLearnerRecordsRepository({ url: "https://project.supabase.co", publishableKey: "publishable", fetcher });
    await repository.saveStandaloneAssessmentAttempt({
      id: "attempt-2", assessment_id: "assessment-a", assessment_revision: 3, activity_id: "assessment", attempt_number: 2,
      score: 1, max_score: 1, score_percent: 100, response: { resultKind: "self_study" }, submitted_at: "2026-12-04T00:00:00Z",
    }, "access-token");
    expect(await repository.listStandaloneAssessmentAttempts("assessment-a", 3, "assessment", "access-token")).toEqual([]);
    const body = JSON.parse(String(calls[0]?.init?.body));
    expect(body).toMatchObject({ assessment_id: "assessment-a", assessment_revision: 3, course_id: null, course_version: null, result_kind: "self_study" });
    expect(String(calls[0]?.url)).toContain("on_conflict=user_id,assessment_id,assessment_revision,activity_id,attempt_number");
    expect(String(calls[1]?.url)).toContain("assessment_revision=eq.3");
  });

  it("restores the latest practice session and upserts it by stable session id", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return calls.length === 1 ? response([{ id: "session-1", session_data: { attempts: [{ result: "correct" }] }, updated_at: "2026-12-04T00:00:00Z" }]) : response(null, 204);
    });
    const repository = createSupabaseLearnerRecordsRepository({ url: "https://project.supabase.co", publishableKey: "publishable", fetcher });
    expect(await repository.loadLatestPracticeSession("access-token")).toMatchObject({ id: "session-1", session_data: { attempts: [{ result: "correct" }] } });
    await repository.savePracticeSession("session-1", { attempts: [{ result: "correct" }] }, 1, 1, true, "access-token");
    expect(calls[1]?.url).toContain("on_conflict=id");
    expect(JSON.parse(String(calls[1]?.init?.body))).toMatchObject({ id: "session-1", completed_count: 1, finished: true });
  });
});
