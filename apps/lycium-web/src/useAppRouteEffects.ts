import { useEffect,type Dispatch,type SetStateAction } from "react";
import type { CourseEntry,SupabaseCourseSession } from "./courseTypes";
import { hostedSupabaseCourseRepository } from "./courseData/supabaseCourseRepository";
import { mergeCourseEntriesByKey } from "./utils/localCourseDrafts";
import { COURSE_CATALOG_PATH,getCourseSectionPath,getSectionPathSlug,parseCourseRoute } from "./utils/courseRouting";
import { writeSettingsBackdropPath } from "./utils/settingsRouteState";
import type { useCourseRouteNavigation } from "./hooks/useCourseRouteNavigation";

type RouteEffects = Pick<ReturnType<typeof useCourseRouteNavigation>, "pushSectionPath" | "rememberCourseSection"> & {
  session: SupabaseCourseSession | null;
  setCourses: Dispatch<SetStateAction<CourseEntry[]>>;
  routeCourses: CourseEntry[];
  currentPath: string;
  currentPathRef: { current: string };
  settingsReturnPathRef: { current: string };
  route: ReturnType<typeof parseCourseRoute>;
  viewRoute: ReturnType<typeof parseCourseRoute>;
  programsLoading: boolean;
  clientMounted: boolean;
  programsByPathSlug: ReadonlyMap<string, unknown>;
  router: { replace: (path: string) => void };
  setCatalogSelectionMode: (value: null) => void;
  resolveCourseKeyFromPath: (slug: string, hostedCourseId?: string | null) => string | null;
};

export function useAppRouteEffects({
  session, setCourses, routeCourses, currentPath, currentPathRef, settingsReturnPathRef,
  route, viewRoute, programsLoading, clientMounted, programsByPathSlug, router,
  setCatalogSelectionMode, resolveCourseKeyFromPath, pushSectionPath, rememberCourseSection,
}: RouteEffects) {
  useEffect(() => {
    if (!session || !hostedSupabaseCourseRepository) return;
    let cancelled = false;
    void hostedSupabaseCourseRepository.listOwnerDrafts(session.userId, session.accessToken).then(drafts => {
      if (!cancelled && drafts.length) setCourses(current => mergeCourseEntriesByKey(drafts.map(course => ({ ...course, source: "remote" as const })), current));
    }).catch(error => console.warn("Unable to load hosted course drafts:", error));
    return () => { cancelled = true; };
  }, [session]);

  useEffect(() => {
    if (currentPath) {
      currentPathRef.current = currentPath;
      if (parseCourseRoute(currentPath).kind !== "settings") {
        settingsReturnPathRef.current = currentPath;
        writeSettingsBackdropPath(currentPath);
      }
    }
  }, [currentPath]);

  useEffect(() => {
    if (route.kind !== "program") return;
    if (programsLoading || !clientMounted) return;
    if (route.programSlug && programsByPathSlug.has(route.programSlug)) return;
    router.replace(COURSE_CATALOG_PATH);
    currentPathRef.current = COURSE_CATALOG_PATH;
  }, [clientMounted, programsLoading, programsByPathSlug, route.kind, route.programSlug, router]);

  useEffect(() => {
    if (viewRoute.kind === "home") {
      return;
    }
    setCatalogSelectionMode(null);
  }, [setCatalogSelectionMode, viewRoute.kind]);

  useEffect(() => {
    if (route.kind !== "course" || !route.courseSlug) return;
    const resolvedKey = resolveCourseKeyFromPath(route.courseSlug, route.hostedCourseId);
    const routeCourse = resolvedKey ? routeCourses.find((course) => course.key === resolvedKey) ?? null : null;
    if (!routeCourse) return;

    const routeSections = routeCourse.data.modules.flatMap((module) => module.sections);
    const firstSection = routeSections[0];
    if (!firstSection) return;
    if (!route.unitSlug) return;

    const sectionIndex = routeSections.findIndex((section) => getSectionPathSlug(section) === route.unitSlug);
    if (sectionIndex >= 0) {
      const routeSection = routeSections[sectionIndex];
      if (routeSection) rememberCourseSection(routeCourse, routeSection, getCourseSectionPath(routeCourse, routeSection));
      return;
    }
    pushSectionPath(routeCourse, firstSection, true);
  }, [
    route.kind,
    route.courseSlug,
    route.hostedCourseId,
    route.unitSlug,
    resolveCourseKeyFromPath,
    routeCourses,
    pushSectionPath,
    rememberCourseSection,
  ]);

}
