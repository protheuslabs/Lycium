import { describe, expect, it } from "vitest";
import { createSupabaseCourseEnrollmentRepository } from "./supabaseCourseEnrollmentRepository";

const enrollment = {
  user_id: "auth-user",
  course_id: "chemistry-101",
  status: "active" as const,
  enrolled_at: "2026-12-03T00:00:00Z",
  created_at: "2026-12-03T00:00:00Z",
  updated_at: "2026-12-03T00:00:00Z",
};

describe("Supabase course enrollments", () => {
  it("lists account-owned enrollments through the authenticated session", async () => {
    let call: { url: string; init?: RequestInit } | undefined;
    const repository = createSupabaseCourseEnrollmentRepository({
      url: "https://project.supabase.co", publishableKey: "publishable",
      fetcher: async (input, init) => {
        call = { url: String(input), init };
        return Response.json([enrollment]);
      },
    });

    await expect(repository.listMine("user-jwt")).resolves.toEqual([enrollment]);
    expect(call?.url).toContain("lycium_course_enrollments");
    expect(call?.url).not.toContain("user_id=eq");
    expect(new Headers(call?.init?.headers).get("Authorization")).toBe("Bearer user-jwt");
  });

  it("creates an idempotent enrollment without accepting a caller-supplied owner", async () => {
    let call: { url: string; init?: RequestInit } | undefined;
    const repository = createSupabaseCourseEnrollmentRepository({
      url: "https://project.supabase.co", publishableKey: "publishable",
      fetcher: async (input, init) => {
        call = { url: String(input), init };
        return Response.json([enrollment]);
      },
    });

    await expect(repository.enroll("chemistry-101", "user-jwt")).resolves.toEqual(enrollment);
    expect(call?.url).toContain("on_conflict=user_id,course_id");
    expect(new Headers(call?.init?.headers).get("Prefer")).toContain("resolution=ignore-duplicates");
    expect(JSON.parse(String(call?.init?.body))).toEqual({ course_id: "chemistry-101" });
    expect(String(call?.init?.body)).not.toContain("user_id");
  });

  it("fetches an existing row after an idempotent duplicate insert returns no representation", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const repository = createSupabaseCourseEnrollmentRepository({
      url: "https://project.supabase.co", publishableKey: "publishable",
      fetcher: async (input, init) => {
        calls.push({ url: String(input), init });
        return Response.json(calls.length === 1 ? [] : [enrollment]);
      },
    });

    await expect(repository.enroll("chemistry-101", "user-jwt")).resolves.toEqual(enrollment);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toContain("course_id=eq.chemistry-101");
  });

  it("updates only enrollment status using the authenticated session", async () => {
    let call: { url: string; init?: RequestInit } | undefined;
    const repository = createSupabaseCourseEnrollmentRepository({
      url: "https://project.supabase.co", publishableKey: "publishable",
      fetcher: async (input, init) => {
        call = { url: String(input), init };
        return Response.json([{ ...enrollment, status: "completed" }]);
      },
    });
    await repository.updateStatus("chemistry-101", "completed", "user-jwt");
    expect(call?.init?.method).toBe("PATCH");
    expect(JSON.parse(String(call?.init?.body))).toEqual({ status: "completed" });
    expect(new Headers(call?.init?.headers).get("Authorization")).toBe("Bearer user-jwt");
  });
});
