export type AcademicInstitution = {
  id: string;
  name: string;
  institution_type: string | null;
  country_code: string | null;
  website_url: string | null;
};

export type AcademicCatalogCourse = {
  id: string;
  catalog_id: string;
  subject_code: string;
  course_number: string;
  title: string;
  description: string | null;
  credits: unknown;
  prerequisites: string[];
  course_url: string | null;
};

export type AcademicCourseEvidence = {
  id: string;
  evidence_type: "syllabus" | "curriculum" | "catalog-detail";
  academic_term: string | null;
  learning_objectives: unknown[];
  topic_coverage: unknown[];
  required_materials: unknown[];
  verification_status: "unverified" | "verified" | "inferred";
};

export type AcademicCourseMapping = {
  id: string;
  mapping_status: "unmapped" | "partial" | "mapped" | "needs-review" | "proposed";
  verification_status: "proposed" | "verified" | "inferred";
  rationale: string;
  courseId: string;
  courseTitle: string;
};

export type AcademicDirectoryRepository = {
  listInstitutions(): Promise<AcademicInstitution[]>;
  listCourses(institutionId: string, query?: string): Promise<AcademicCatalogCourse[]>;
  getCourseEvidence(catalogCourseId: string): Promise<AcademicCourseEvidence[]>;
  getCourseMappings(catalogCourseId: string): Promise<AcademicCourseMapping[]>;
};

export function createAcademicDirectoryRepository({
  url,
  publishableKey,
  fetcher = fetch,
}: {
  url: string;
  publishableKey: string;
  fetcher?: typeof fetch;
}): AcademicDirectoryRepository {
  const root = url.replace(/\/$/, "");
  if (!/^https:\/\//.test(root) || !publishableKey.trim()) {
    throw new Error("Academic Directory requires a valid Supabase URL and publishable key.");
  }
  const request = async <T,>(table: string, params: Record<string, string>): Promise<T[]> => {
    const search = new URLSearchParams(params);
    const response = await fetcher(`${root}/rest/v1/${table}?${search}`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}` },
    });
    if (!response.ok) throw new Error(`Academic Directory request failed (${response.status}): ${table}`);
    return response.json() as Promise<T[]>;
  };
  return {
    listInstitutions: () => request<AcademicInstitution>("academic_institutions", {
      select: "id,name,institution_type,country_code,website_url",
      status: "eq.published",
      order: "name.asc",
    }),
    async listCourses(institutionId, query = "") {
      const catalogs = await request<{ id: string }>("academic_catalogs", {
        select: "id",
        institution_id: `eq.${institutionId}`,
        status: "eq.published",
        order: "catalog_year.desc.nullslast",
      });
      if (!catalogs.length) return [];
      const normalized = query.trim();
      const rows = await request<AcademicCatalogCourse>("academic_catalog_courses", {
        select: "id,catalog_id,subject_code,course_number,title,description,credits,prerequisites,course_url",
        catalog_id: `in.(${catalogs.map(catalog => catalog.id).join(",")})`,
        status: "eq.published",
        order: "subject_code.asc,course_number.asc",
      });
      if (!normalized) return rows;
      const needle = normalized.toLocaleLowerCase();
      return rows.filter(course => `${course.subject_code} ${course.course_number} ${course.title} ${course.description ?? ""}`.toLocaleLowerCase().includes(needle));
    },
    getCourseEvidence: catalogCourseId => request<AcademicCourseEvidence>("academic_course_evidence", {
      select: "id,evidence_type,academic_term,learning_objectives,topic_coverage,required_materials,verification_status",
      catalog_course_id: `eq.${catalogCourseId}`,
      status: "eq.published",
      order: "evidence_type.asc,id.asc",
    }),
    async getCourseMappings(catalogCourseId) {
      const mappings = await request<{ id: string; mapping_status: AcademicCourseMapping["mapping_status"]; verification_status: AcademicCourseMapping["verification_status"]; rationale: string; lycium_course_id: string }>("academic_course_mappings", {
        select: "id,mapping_status,verification_status,rationale,lycium_course_id",
        catalog_course_id: `eq.${catalogCourseId}`,
        mapping_status: "not.eq.unmapped",
        order: "mapping_status.asc,id.asc",
      });
      if (!mappings.length) return [];
      const courseIds = [...new Set(mappings.map(mapping => mapping.lycium_course_id))];
      const courses = await request<{ id: string; title: string; status: string }>("lycium_courses", {
        select: "id,title,status",
        id: `in.(${courseIds.join(",")})`,
        status: "eq.published",
      });
      const byId = new Map(courses.map(course => [course.id, course]));
      return mappings.flatMap(mapping => {
        const course = byId.get(mapping.lycium_course_id);
        return course ? [{ id: mapping.id, mapping_status: mapping.mapping_status, verification_status: mapping.verification_status, rationale: mapping.rationale, courseId: course.id, courseTitle: course.title }] : [];
      });
    },
  };
}

export const academicDirectoryRepository =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createAcademicDirectoryRepository({
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      })
    : null;
