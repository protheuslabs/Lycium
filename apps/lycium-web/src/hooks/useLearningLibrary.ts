import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CourseEntry, SupabaseCourseSession } from "../courseTypes";
import { browserStorage } from "../runtime/appRuntime";
import { buildLearningLibrary, type LearningRecord } from "../utils/learningLibrary";
import { hostedSupabaseLearnerRecordsRepository } from "../runtime/supabaseLearnerRecordsRepository";
import { getFlatCourseSections, getCourseSectionPath } from "../utils/courseRouting";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("focus", onChange);
  };
}

export function useLearningLibrary(courses: CourseEntry[], session?: SupabaseCourseSession | null) {
  const [hostedProgressState, setHostedProgressState] = useState<{
    userId: string;
    records: Record<string, LearningRecord["progress"]>;
  } | null>(null);
  const hostedCourseSignature = courses
    .filter((course) => course.key.startsWith("hosted:"))
    .map((course) => course.key.slice("hosted:".length))
    .join("\u001f");
  const getSnapshot = useCallback(
    () =>
      JSON.stringify(
        Object.fromEntries(
          courses.map((course) => [
            course.key,
            {
              progress: browserStorage.readProgress(session ? `${course.key}::account:${session.userId}` : course.key),
              bookmark: browserStorage.readBookmark(session ? `${course.key}::account:${session.userId}` : course.key),
            },
          ]),
        ),
      ),
    [courses, session?.userId],
  );
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => "{}");
  useEffect(() => {
    let active = true;
    const repository = hostedSupabaseLearnerRecordsRepository;
    if (!session || !repository) return () => { active = false; };
    const hostedIds = hostedCourseSignature ? hostedCourseSignature.split("\u001f") : [];
    void Promise.all(hostedIds.map(async (id) => {
      const record = await repository.loadProgress(id, session.accessToken);
      return [`hosted:${id}`, record] as const;
    })).then((records) => {
      if (!active) return;
      setHostedProgressState({ userId: session.userId, records: Object.fromEntries(records.filter(([, record]) => record).map(([key, record]) => [key, {
        completedSectionIds: record!.completedSectionIds,
        sectionStatuses: record!.sectionStatuses,
        lastVisitedSectionId: record!.lastVisitedSectionId,
      }])) });
    }).catch((error) => console.warn("Hosted learning progress could not be loaded:", error));
    return () => { active = false; };
  }, [hostedCourseSignature, session?.accessToken, session?.userId]);
  const hostedProgress = hostedProgressState && session && hostedProgressState.userId === session.userId
    ? hostedProgressState.records
    : {};
  return useMemo(
    () => {
      const records = JSON.parse(snapshot) as Record<string, LearningRecord>;
      for (const course of courses) {
        const remote = hostedProgress[course.key];
        if (!remote) continue;
        const local = records[course.key] ?? { progress: null, bookmark: null };
        const completedSectionIds = [...new Set([...(local.progress?.completedSectionIds ?? []), ...remote.completedSectionIds])];
        const sectionStatuses = { ...remote.sectionStatuses, ...(local.progress?.sectionStatuses ?? {}) };
        for (const id of completedSectionIds) sectionStatuses[id] = "completed";
        const lastVisitedSectionId = local.progress?.lastVisitedSectionId ?? remote.lastVisitedSectionId;
        const section = getFlatCourseSections(course).find((candidate) => candidate.id === lastVisitedSectionId);
        records[course.key] = {
          progress: { completedSectionIds, sectionStatuses, lastVisitedSectionId },
          bookmark: local.bookmark ?? (section ? {
            course_key: course.key,
            course_title: course.title,
            section_id: section.id,
            section_title: section.title,
            path: getCourseSectionPath(course, section),
          } : null),
        };
      }
      return buildLearningLibrary(courses, records);
    },
    [courses, hostedProgress, snapshot],
  );
}
