import { describe, expect, it, vi } from "vitest";
import { createAcademicDirectoryRepository } from "./academicDirectoryRepository";

describe("Academic Directory repository", () => {
  it("loads published institution and catalog records through public PostgREST reads", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const body = url.pathname.endsWith("academic_institutions")
        ? [{ id: "utah", name: "University of Utah", institution_type: "public", country_code: "US", website_url: "https://utah.edu" }]
        : url.pathname.endsWith("academic_catalogs")
          ? [{ id: "utah-chem-2026" }]
          : [{ id: "chem1210", catalog_id: "utah-chem-2026", subject_code: "CHEM", course_number: "1210", title: "General Chemistry I", description: "Introductory chemistry.", credits: { units: 4 }, prerequisites: [], course_url: "https://catalog.utah.edu/courses/2037531" }];
      void init;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const repository = createAcademicDirectoryRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher });

    await expect(repository.listInstitutions()).resolves.toMatchObject([{ id: "utah", name: "University of Utah" }]);
    await expect(repository.listCourses("utah", "1210")).resolves.toMatchObject([{ course_number: "1210", title: "General Chemistry I" }]);
    expect(fetcher).toHaveBeenCalledTimes(3);
    const firstCall = fetcher.mock.calls[0]!;
    expect(new Headers(firstCall[1]?.headers).get("apikey")).toBe("sb_publishable_test");
  });

  it("rejects invalid public configuration and reports hosted API errors", async () => {
    expect(() => createAcademicDirectoryRepository({ url: "not-a-url", publishableKey: "key" })).toThrow(/valid Supabase/);
    const repository = createAcademicDirectoryRepository({
      url: "https://project.supabase.co", publishableKey: "key",
      fetcher: async () => new Response("denied", { status: 403 }),
    });
    await expect(repository.listInstitutions()).rejects.toThrow(/403/);
  });
});
