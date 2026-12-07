import { useMemo } from "react";
import type { CourseEntry, CourseSection, LyciumAccountAuth } from "../../courseTypes";
import type { LyciumCourseEnrollment } from "../../runtime/supabaseCourseEnrollmentRepository";
import { useLearningLibrary } from "../../hooks/useLearningLibrary";
import { requestAccountOpen } from "../../utils/accountEvents";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import LearnerHome from "./LearnerHome";
import MyLearning from "./MyLearning";
import { getCourseLifecycleSummary } from "../../utils/courseLifecycle";

type LearnerPagesProps = {
  page: "landing" | "learning";
  courses: CourseEntry[];
  onOpenCourse: (course: CourseEntry) => void;
  onOpenSection: (course: CourseEntry, section: CourseSection) => void;
  auth: LyciumAccountAuth;
  enrollment: { enrollments: LyciumCourseEnrollment[]; loading: boolean; error: string };
  isLoadingCourses?: boolean;
};

export default function LearnerPages({ page, courses, onOpenCourse, onOpenSection, auth, enrollment, isLoadingCourses = false }: LearnerPagesProps) {
  const library = useLearningLibrary(courses);
  const publicCourses = useMemo(() => courses.filter((course) => getCourseLifecycleSummary(course).status === "published"), [courses]);
  const discoveryLibrary = useLearningLibrary(publicCourses);
  const learningCourses = useMemo(() => {
    if (page !== "learning" || !auth.session) return courses;
    const enrolledIds = new Set(enrollment.enrollments
      .filter((item) => item.status !== "withdrawn")
      .map((item) => item.course_id));
    const locallyStartedKeys = new Set(library.items.filter((item) => item.started && !item.course.key.startsWith("hosted:")).map((item) => item.course.key));
    return courses.filter((course) => course.key.startsWith("hosted:")
      ? enrolledIds.has(course.key.slice("hosted:".length))
      : locallyStartedKeys.has(course.key));
  }, [auth.session, courses, enrollment.enrollments, library.items, page]);
  const myLearningLibrary = useLearningLibrary(learningCourses, auth.session);
  return (
    <div className="learner-page-shell">
      {page === "landing" ? (
        <LearnerHome library={discoveryLibrary} onOpenCourse={onOpenCourse} isLoadingCourses={isLoadingCourses} />
      ) : (
        <MyLearning
          library={myLearningLibrary}
          onOpenCourse={onOpenCourse}
          onOpenSection={onOpenSection}
          isAuthenticated={Boolean(auth.session)}
          isRestoringAuth={auth.restoring}
          isLoadingEnrollments={enrollment.loading}
          enrollmentError={enrollment.error}
          onRequestSignIn={requestAccountOpen}
          isLoadingCourses={isLoadingCourses}
        />
      )}
      <CatalogFooter />
    </div>
  );
}
