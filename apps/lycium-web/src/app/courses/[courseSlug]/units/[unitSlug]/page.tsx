import { Suspense } from "react";
import LyciumClientShell from "../../../../LyciumClientShell";
import { localCourses } from "../../../../../courseData/localCourses";
import { getCoursePathSlug, getFlatCourseSections, getSectionPathSlug } from "../../../../../utils/courseRouting";

const EMPTY_COURSE_SLUG = "__lycium-empty-course__";
const EMPTY_UNIT_SLUG = "__lycium-empty-unit__";

export function generateStaticParams() {
  const params = localCourses.flatMap((course) =>
    getFlatCourseSections(course).map((section) => ({
      courseSlug: getCoursePathSlug(course),
      unitSlug: getSectionPathSlug(section),
    })),
  );
  return params.length || process.env.NEXT_OUTPUT !== "export" ? params : [{ courseSlug: EMPTY_COURSE_SLUG, unitSlug: EMPTY_UNIT_SLUG }];
}

type CourseUnitPageProps = {
  params: Promise<{ courseSlug: string; unitSlug: string }>;
};

export default async function CourseUnitPage({ params }: CourseUnitPageProps) {
  const resolvedParams = await params;
  return (
    <Suspense fallback={null}>
      <LyciumClientShell initialPath={`/Lycium/courses/${resolvedParams.courseSlug}/units/${resolvedParams.unitSlug}`} />
    </Suspense>
  );
}
