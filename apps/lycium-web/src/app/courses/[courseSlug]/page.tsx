import { Suspense } from "react";
import LyciumClientShell from "../../LyciumClientShell";
import { localCourses } from "../../../courseData/localCourses";
import { getCoursePathSlug } from "../../../utils/courseRouting";

const EMPTY_COURSE_SLUG = "__lycium-empty-course__";

export function generateStaticParams() {
  const params = localCourses.map((course) => ({
    courseSlug: getCoursePathSlug(course),
  }));
  params.push({ courseSlug: "hosted" });
  return params.length || process.env.NEXT_OUTPUT !== "export" ? params : [{ courseSlug: EMPTY_COURSE_SLUG }];
}

type CoursePageProps = {
  params: Promise<{ courseSlug: string }>;
};

export default async function CoursePage({ params }: CoursePageProps) {
  const resolvedParams = await params;
  return (
    <Suspense fallback={null}>
      <LyciumClientShell initialPath={`/Lycium/courses/${resolvedParams.courseSlug}`} />
    </Suspense>
  );
}
