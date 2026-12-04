import { useCallback, useEffect, useMemo, useState } from "react";
import { browserStorage } from "../runtime/appRuntime";
import type { CourseEntry, CourseProgressRecord, CourseSection, SectionStatus } from "../courseTypes";
import type { SupabaseCourseSession } from "../courseTypes";
import { hostedSupabaseLearnerRecordsRepository } from "../runtime/supabaseLearnerRecordsRepository";
import {
  areProgressRecordsEqual,
  DEFAULT_PROGRESS,
  markSectionSeen,
  normalizeCompletedSectionIds,
  normalizeProgressRecord,
  normalizeSectionStatuses,
  resolveSectionStatusTransition,
  resolveSectionStatuses,
} from "../utils/courseProgress";

type UseCourseProgressStateOptions = {
  selectedCourse?: CourseEntry | null;
  sections: CourseSection[];
  orderMandatory: boolean;
  session: SupabaseCourseSession | null;
  currentSectionId?: string | null;
};

type CourseProgressState = {
  courseKey: string | null;
  progress: CourseProgressRecord;
};

const courseProgressCache = new Map<string, CourseProgressRecord>();

function readCachedCourseProgress(courseKey: string | null): CourseProgressRecord {
  if (!courseKey) {
    return DEFAULT_PROGRESS;
  }

  const cachedProgress = courseProgressCache.get(courseKey);
  if (cachedProgress) {
    return cachedProgress;
  }

  try {
    const storedProgress = normalizeProgressRecord(browserStorage.readProgress(courseKey));
    courseProgressCache.set(courseKey, storedProgress);
    return storedProgress;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function cacheCourseProgress(courseKey: string, progress: CourseProgressRecord): void {
  courseProgressCache.set(courseKey, progress);
  browserStorage.writeProgress(courseKey, progress);
}

export function useCourseProgressState({
  selectedCourse,
  sections,
  orderMandatory,
  session,
  currentSectionId,
}: UseCourseProgressStateOptions) {
  const courseKey = selectedCourse?.key ?? null;
  const accountKey = session?.userId ? `${courseKey ?? ""}::account:${session.userId}` : courseKey;
  const hostedCourseId = courseKey?.startsWith("hosted:") ? courseKey.slice("hosted:".length) : null;
  const [remoteProgressReady, setRemoteProgressReady] = useState(!session || !hostedCourseId);
  const [progressState, setProgressState] = useState<CourseProgressState>(() => ({
    courseKey: accountKey,
    progress: readCachedCourseProgress(accountKey),
  }));

  const normalizeProgressForCourse = useCallback(
    (candidate: CourseProgressRecord): CourseProgressRecord => {
      const sectionIds = new Set(sections.map((section) => section.id));
      const normalizedCompletedIds = normalizeCompletedSectionIds(candidate.completedSectionIds).filter((sectionId) =>
        sectionIds.has(sectionId),
      );
      const completedSet = new Set(normalizedCompletedIds);
      const normalizedStatuses = normalizeSectionStatuses(candidate.sectionStatuses);
      const sectionStatuses: Record<string, SectionStatus> = {};

      for (const [sectionId, status] of Object.entries(normalizedStatuses)) {
        if (!sectionIds.has(sectionId) || status === "locked" || completedSet.has(sectionId)) {
          continue;
        }

        if (status === "seen" || status === "timed") {
          sectionStatuses[sectionId] = status;
        }
      }

      for (const sectionId of normalizedCompletedIds) {
        sectionStatuses[sectionId] = "completed";
      }

      return {
        completedSectionIds: normalizedCompletedIds,
        sectionStatuses,
        lastVisitedSectionId: typeof candidate.lastVisitedSectionId === "string" && sectionIds.has(candidate.lastVisitedSectionId)
          ? candidate.lastVisitedSectionId
          : null,
      };
    },
    [sections],
  );

  const cachedProgress = readCachedCourseProgress(accountKey);
  const sourceProgress =
    progressState.courseKey === accountKey && areProgressRecordsEqual(progressState.progress, cachedProgress)
      ? progressState.progress
      : cachedProgress;
  const visibleProgress = useMemo(
    () => markSectionSeen(normalizeProgressForCourse(sourceProgress), currentSectionId),
    [currentSectionId, normalizeProgressForCourse, sourceProgress],
  );

  const persistProgress = useCallback(
    (nextProgress: CourseProgressRecord) => {
      if (!accountKey) {
        return;
      }

      cacheCourseProgress(accountKey, nextProgress);
      if (session && hostedCourseId && hostedSupabaseLearnerRecordsRepository && remoteProgressReady) {
        const completionState = sections.length > 0 && sections.every((section) => nextProgress.completedSectionIds.includes(section.id))
          ? "completed"
          : "in_progress";
        void hostedSupabaseLearnerRecordsRepository
          .saveProgress(hostedCourseId, nextProgress, completionState, session.accessToken)
          .catch((err) => console.warn("Could not sync course learning progress:", err));
      }
    },
    [accountKey, hostedCourseId, remoteProgressReady, sections, session],
  );

  const resolvedSectionStatuses = useMemo(
    () =>
      resolveSectionStatuses(
        sections,
        visibleProgress.completedSectionIds,
        visibleProgress.sectionStatuses,
        Boolean(orderMandatory),
      ),
    [orderMandatory, sections, visibleProgress.completedSectionIds, visibleProgress.sectionStatuses],
  );

  const completedSectionIds = useMemo(
    () => new Set(visibleProgress.completedSectionIds),
    [visibleProgress.completedSectionIds],
  );

  const handleSectionTimedStatusChange = useCallback(
    (sectionId: string, hasTimedQuizInProgress: boolean) => {
      if (!courseKey) {
        return;
      }

      setProgressState((prev) => {
        const baseProgress = normalizeProgressForCourse(
          prev.courseKey === accountKey ? prev.progress : readCachedCourseProgress(accountKey),
        );
        if (baseProgress.completedSectionIds.includes(sectionId)) {
          return prev;
        }

        const targetStatus: SectionStatus = hasTimedQuizInProgress ? "timed" : "seen";
        const nextStatus = resolveSectionStatusTransition(baseProgress.sectionStatuses[sectionId], targetStatus);
        if (baseProgress.sectionStatuses[sectionId] === nextStatus) {
          return prev;
        }

        const nextProgress = normalizeProgressForCourse({
          completedSectionIds: baseProgress.completedSectionIds,
          sectionStatuses: { ...baseProgress.sectionStatuses, [sectionId]: nextStatus },
          lastVisitedSectionId: currentSectionId ?? sectionId,
        });

        if (areProgressRecordsEqual(baseProgress, nextProgress)) {
          return prev;
        }

        persistProgress(nextProgress);
        return { courseKey: accountKey, progress: nextProgress };
      });
    },
    [accountKey, courseKey, currentSectionId, normalizeProgressForCourse, persistProgress],
  );

  const handleCompleteSection = useCallback(
    (sectionId: string) => {
      if (!courseKey) {
        return;
      }

      setProgressState((prev) => {
        const baseProgress = normalizeProgressForCourse(
          prev.courseKey === accountKey ? prev.progress : readCachedCourseProgress(accountKey),
        );
        const completedSectionIds = Array.from(new Set([...baseProgress.completedSectionIds, sectionId]));
        const nextProgress = normalizeProgressForCourse({
          completedSectionIds,
          sectionStatuses: { ...baseProgress.sectionStatuses, [sectionId]: "completed" },
          lastVisitedSectionId: currentSectionId ?? sectionId,
        });

        if (areProgressRecordsEqual(baseProgress, nextProgress)) {
          return prev;
        }

        persistProgress(nextProgress);
        return { courseKey: accountKey, progress: nextProgress };
      });
    },
    [accountKey, courseKey, currentSectionId, normalizeProgressForCourse, persistProgress],
  );

  useEffect(() => {
    if (!session || !hostedCourseId || !accountKey || !hostedSupabaseLearnerRecordsRepository) {
      setRemoteProgressReady(true);
      return;
    }
    let active = true;
    setRemoteProgressReady(false);
    const local = normalizeProgressForCourse(readCachedCourseProgress(accountKey));
    void hostedSupabaseLearnerRecordsRepository.loadProgress(hostedCourseId, session.accessToken)
      .then((stored) => {
        if (!active || !stored) return;
        const remote = normalizeProgressRecord(stored);
        const completedSectionIds = [...new Set([...local.completedSectionIds, ...remote.completedSectionIds])];
        const sectionStatuses = { ...remote.sectionStatuses, ...local.sectionStatuses };
        for (const sectionId of completedSectionIds) sectionStatuses[sectionId] = "completed";
        const merged = normalizeProgressForCourse({
          completedSectionIds,
          sectionStatuses,
          lastVisitedSectionId: local.lastVisitedSectionId ?? remote.lastVisitedSectionId,
        });
        cacheCourseProgress(accountKey, merged);
        setProgressState({ courseKey: accountKey, progress: merged });
      })
      .catch((err) => console.warn("Hosted course progress could not be restored:", err))
      .finally(() => { if (active) setRemoteProgressReady(true); });
    return () => { active = false; };
  }, [accountKey, hostedCourseId, normalizeProgressForCourse, session]);

  useEffect(() => {
    if (!accountKey || !courseKey || !currentSectionId) {
      return;
    }
    const persistedProgress = normalizeProgressForCourse(readCachedCourseProgress(accountKey));
    const nextProgress = { ...visibleProgress, lastVisitedSectionId: currentSectionId };
    if (!areProgressRecordsEqual(persistedProgress, nextProgress)) {
      persistProgress(nextProgress);
      setProgressState({ courseKey: accountKey, progress: nextProgress });
    }
  }, [accountKey, courseKey, currentSectionId, normalizeProgressForCourse, persistProgress, visibleProgress]);

  return {
    progress: visibleProgress,
    resolvedSectionStatuses,
    completedSectionIds,
    handleSectionTimedStatusChange,
    handleCompleteSection,
  };
}
