import { describe, expect, it } from "vitest";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";
import { createSupabaseCourseRepository } from "./supabaseCourseRepository";

const course: LyciumCourseEntry = {
  key: "general-chemistry-artifact-production-sample",
  title: courseData.title,
  data: courseData as LyciumCourseEntry["data"],
  source: "remote",
  status: "draft",
};

describe("Supabase course persistence", () => {
  it("creates and revises a validated draft through one atomic authenticated RPC each", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify({ course_id: course.key, version: calls.length, status: "draft" }), { status: 200 });
    };
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher });
    await expect(repository.createDraft(course, "user-1", "")).rejects.toThrow(/authenticated owner/);
    await repository.createDraft(course, "user-1", "user-access-token");
    await repository.saveDraft(course.key, course, "user-1", "user-access-token");
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.url).toContain("/rpc/save_lycium_course_draft");
      expect(new Headers(call.init?.headers).get("Authorization")).toBe("Bearer user-access-token");
      const body = JSON.parse(String(call.init?.body)) as Record<string, unknown>;
      expect(body).toMatchObject({ p_course_id: course.key, p_title: course.title, p_validation: { valid: true } });
      expect(body.p_document).toEqual(course.data);
    }
  });

  it("retrieves the authenticated owner's latest draft revision", async () => {
    const calls: string[] = [];
    const fetcher = async (input: RequestInfo | URL) => {
      const url = new URL(String(input)); calls.push(url.pathname + url.search);
      if (url.pathname.endsWith("lycium_courses")) return new Response(JSON.stringify([{ id: course.key, title: course.title, short_description: "", discipline: "chemistry", academic_level: "undergrad", status: "draft", published_version: null }]), { status: 200 });
      if (url.searchParams.has("version")) return new Response(JSON.stringify([{ course_id: course.key, version: 3, document: course.data, validation: { valid: true } }]), { status: 200 });
      return new Response(JSON.stringify([{ version: 3 }]), { status: 200 });
    };
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "key", fetcher });
    const draft = await repository.getOwnerDraft(course.key, "user-1", "user-access-token");
    expect(draft).toMatchObject({ key: course.key, status: "draft", data: course.data });
    expect(calls).toHaveLength(3);
  });

  it("treats a pending revision of a published course as a private editable draft", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("lycium_courses")) return new Response(JSON.stringify([{ id: course.key, title: course.title, short_description: "", discipline: "chemistry", academic_level: "undergrad", status: "published", published_version: 4 }]), { status: 200 });
      if (url.searchParams.has("version")) return new Response(JSON.stringify([{ course_id: course.key, version: 5, document: course.data, validation: { valid: true } }]), { status: 200 });
      return new Response(JSON.stringify([{ version: 5 }]), { status: 200 });
    };
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "key", fetcher });
    const draft = await repository.getOwnerDraft(course.key, "user-1", "user-access-token");
    expect(draft).toMatchObject({ key: course.key, status: "draft", data: course.data });
  });

  it("does not expose a client-side publish operation", () => {
    const repository = createSupabaseCourseRepository({ url: "https://project.supabase.co", publishableKey: "key" });
    expect(repository).not.toHaveProperty("publishCourse");
  });
});
