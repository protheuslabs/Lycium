import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { CourseData, CourseEntry } from "../courseTypes";
import type { SupabaseCourseSession } from "../courseData/supabaseCourseAuth";
import { hostedSupabaseCourseRepository } from "../courseData/supabaseCourseRepository";
import {
  createLocalCourseFork,
  createManualCourseDraft,
  deletePersistedLocalCourseDraft,
  exportLocalCourseDraftToJson,
  getLocalDraftMetadata,
  importLocalCourseDraftFromJson,
  persistLocalCourseDraft,
  saveLocalCourseDraftConflictSafe,
} from "../utils/localCourseDrafts";

type UseCourseEditingActionsArgs = {
  courses: CourseEntry[];
  courseSession?: SupabaseCourseSession | null;
  setCourses: Dispatch<SetStateAction<CourseEntry[]>>;
  openCourseByEntry: (course: CourseEntry, replace?: boolean) => Promise<void>;
  onManualCourseCreated?: (course: CourseEntry) => void;
};

function safeDraftFilename(course: CourseEntry): string {
  const stem = course.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);

  return `${stem || "lycium-course-draft"}.lycium-draft.json`;
}

export function useCourseEditingActions({ courses, courseSession, setCourses, openCourseByEntry, onManualCourseCreated }: UseCourseEditingActionsArgs) {
  const saveCourseDraft = useCallback(
    (courseKey: string, data: CourseData) => {
      const sourceCourse = courses.find((course) => course.key === courseKey);
      let conflictCourseToOpen: CourseEntry | null = null;

      setCourses((currentCourses) => {
        const course = currentCourses.find((currentCourse) => currentCourse.key === courseKey);
        if (!course) {
          return currentCourses;
        }

        const saveResult = saveLocalCourseDraftConflictSafe(course, data);
        if (!saveResult.conflictDetected) {
          return currentCourses.map((currentCourse) =>
            currentCourse.key === courseKey ? saveResult.course : currentCourse,
          );
        }

        conflictCourseToOpen = saveResult.course;
        const retainedCourses = currentCourses.filter(
          (currentCourse) =>
            currentCourse.key !== courseKey &&
            currentCourse.key !== saveResult.course.key &&
            currentCourse.key !== saveResult.persistedCourse?.key,
        );

        return [saveResult.course, saveResult.persistedCourse ?? course, ...retainedCourses];
      });

      queueMicrotask(() => {
        if (conflictCourseToOpen) {
          void openCourseByEntry(conflictCourseToOpen, true);
        }
      });
      if (sourceCourse && courseSession && hostedSupabaseCourseRepository) {
        const entry: CourseEntry = { ...sourceCourse, title: data.title || sourceCourse.title, data, source: "remote", status: "draft" };
        const persist = sourceCourse.status === "draft" && sourceCourse.source === "remote"
          ? hostedSupabaseCourseRepository.saveDraft(sourceCourse.key.replace(/^hosted:/, ""), entry, courseSession.userId, courseSession.accessToken)
          : hostedSupabaseCourseRepository.createDraft(entry, courseSession.userId, courseSession.accessToken);
        void persist.then(saved => {
          setCourses(current => current.map(course => course.key === courseKey ? { ...saved, key: courseKey, source: "remote" as const } : course));
        }).catch(error => console.error("Hosted course draft save failed:", error));
      }
    },
    [courseSession, courses, openCourseByEntry, setCourses],
  );

  const forkCourse = useCallback(
    (course: CourseEntry) => {
      const fork = createLocalCourseFork(course);

      setCourses((currentCourses) => [fork, ...currentCourses]);
      persistLocalCourseDraft(fork);
      void openCourseByEntry(fork);
    },
    [openCourseByEntry, setCourses],
  );

  const createManualCourse = useCallback(() => {
    const course = createManualCourseDraft();
    persistLocalCourseDraft(course);
    setCourses((currentCourses) => [course, ...currentCourses]);
    onManualCourseCreated?.(course);
    void openCourseByEntry(course);
  }, [onManualCourseCreated, openCourseByEntry, setCourses]);

  const deleteCourseDraft = useCallback(
    (course: CourseEntry) => {
      deletePersistedLocalCourseDraft(course.key);
      setCourses((currentCourses) => currentCourses.filter((currentCourse) => currentCourse.key !== course.key));
    },
    [setCourses],
  );

  const resetCourseDraft = useCallback(
    (course: CourseEntry) => {
      const draft = getLocalDraftMetadata(course);
      deletePersistedLocalCourseDraft(course.key);
      let targetCourse: CourseEntry | null = null;
      setCourses((currentCourses) => {
        const nextCourses = currentCourses.filter((currentCourse) => currentCourse.key !== course.key);
        targetCourse = nextCourses.find((currentCourse) => currentCourse.key === draft?.parentCourseKey) ?? nextCourses[0] ?? null;
        return nextCourses;
      });
      queueMicrotask(() => {
        if (targetCourse) {
          void openCourseByEntry(targetCourse, true);
        }
      });
    },
    [openCourseByEntry, setCourses],
  );

  const exportCourseDraft = useCallback((course: CourseEntry) => {
    const blob = new Blob([exportLocalCourseDraftToJson(course)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeDraftFilename(course);
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, []);

  const importCourseDraft = useCallback(
    async (file: File) => {
      try {
        const importedCourse = importLocalCourseDraftFromJson(await file.text());
        persistLocalCourseDraft(importedCourse);
        setCourses((currentCourses) => [
          importedCourse,
          ...currentCourses.filter((currentCourse) => currentCourse.key !== importedCourse.key),
        ]);
        void openCourseByEntry(importedCourse);
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "Unable to import local draft.");
      }
    },
    [openCourseByEntry, setCourses],
  );

  return {
    createManualCourse,
    deleteCourseDraft,
    exportCourseDraft,
    forkCourse,
    importCourseDraft,
    resetCourseDraft,
    saveCourseDraft,
  };
}
