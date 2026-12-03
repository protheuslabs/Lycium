import { describe, expect, it } from "vitest";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";
import { createSupabaseCourseRepository } from "./supabaseCourseRepository";

const course: LyciumCourseEntry = {
  key: "chemistry-atomic-structure-demo",
  title: courseData.title,
  data: courseData as LyciumCourseEntry["data"],
  source: "remote",
  status: "draft",
};

describe("Supabase course persistence", () => {
  it("requires authentication and stores validated drafts as immutable JSON versions", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.includes("lycium_courses")) return new Response(JSON.stringify([{ id: course.key, title: course.title, short_description: "", discipline: "chemistry", academic_level: "undergrad", status: "draft", published_version: null }]), { status: 201 });
      return new Response(JSON.stringify([{ course_id: course.key, version: 1 }]), { status: 201 });
    };
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher });
    await expect(repository.createDraft(course, "user-1", "")).rejects.toThrow(/authenticated owner/);
    await repository.createDraft(course, "user-1", "user-access-token");
    expect(calls).toHaveLength(2);
    const savedVersion = JSON.parse(String(calls[1]?.init?.body)) as Record<string, unknown>;
    expect(savedVersion).toMatchObject({ course_id: course.key, version: 1, created_by: "user-1", validation: { valid: true } });
    expect(savedVersion.document).toEqual(course.data);
    expect(new Headers(calls[0]?.init?.headers).get("Authorization")).toBe("Bearer user-access-token");
  });

  it("does not expose a client-side publish operation", () => {
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "key" });
    expect(repository).not.toHaveProperty("publishCourse");
  });
});
