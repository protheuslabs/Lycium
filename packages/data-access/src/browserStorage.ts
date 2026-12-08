import type {
  LyciumBookmarkRecord,
  LyciumCourseEntry,
  LyciumCourseFeedbackRecord,
  LyciumEvidenceArtifactSubmission,
  LyciumProgressRecord,
  LyciumQuizProgressRecord,
  LyciumVideoProgressRecord,
  LyciumThemeMode,
  ProgressRepository,
} from "./types";

function getLocalStorage(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function readJson<T>(key: string): T | null {
  const storage = getLocalStorage();
  if (!storage) {
    return null;
  }

  try {
    const value = storage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  storage.setItem(key, JSON.stringify(value));
}

export function getCourseProgressStorageKey(courseKey: string): string {
  return `lycium-progress-${courseKey}`;
}

export function getCourseBookmarkStorageKey(courseKey: string): string {
  return `lycium-bookmark-${courseKey}`;
}

export function getCourseFeedbackStorageKey(courseKey: string): string {
  return `lycium-course-feedback-${courseKey}`;
}

export function getQuizProgressStorageKey(courseKey: string, quizKey: string): string {
  return `lycium-quiz-progress-${courseKey || "course"}-${quizKey || "quiz"}`;
}

export function getQuizMarkerStorageKey(courseKey: string, quizKey: string): string {
  return `lycium-quiz-marker-${courseKey || "course"}-${quizKey || "quiz"}`;
}

export function getLessonNoteStorageKey(courseKey: string, sectionKey: string): string {
  return `lycium-lesson-note-${courseKey || "course"}-${sectionKey || "section"}`;
}

export type LessonNoteFormat = "markdown" | "cornell" | "outline" | "active-recall" | "feynman";
export type LessonNoteMetadata = { courseKey?: string; sectionKey?: string; storageKey?: string; courseTitle?: string; sectionTitle?: string; format?: LessonNoteFormat; personal?: boolean };
export type LessonNoteEntry = { courseKey: string; sectionKey: string; storageKey: string; note: string; courseTitle: string; sectionTitle: string; format: LessonNoteFormat; personal: boolean };

function normalizeLessonNoteMetadata(value: unknown): LessonNoteMetadata {
  if (!value || typeof value !== "object") return {};
  const metadata = value as LessonNoteMetadata;
  const formats: LessonNoteFormat[] = ["markdown", "cornell", "outline", "active-recall", "feynman"];
  return { courseKey: typeof metadata.courseKey === "string" ? metadata.courseKey : undefined, sectionKey: typeof metadata.sectionKey === "string" ? metadata.sectionKey : undefined, storageKey: typeof metadata.storageKey === "string" ? metadata.storageKey : undefined, courseTitle: typeof metadata.courseTitle === "string" ? metadata.courseTitle : undefined, sectionTitle: typeof metadata.sectionTitle === "string" ? metadata.sectionTitle : undefined, format: formats.includes(metadata.format as LessonNoteFormat) ? metadata.format : undefined, personal: metadata.personal === true };
}

export function getVideoProgressStorageKey(courseKey: string, sectionKey: string, videoKey: string): string {
  return `lycium-video-progress-${courseKey || "course"}-${sectionKey || "section"}-${videoKey || "video"}`;
}

export function getLocalCourseDraftsStorageKey(): string {
  return "lycium-local-course-drafts";
}

export function getProgramArtifactsStorageKey(): string {
  return "lycium-program-artifacts";
}

export function createBrowserStorageRepository() {
  return {
    readLocalCourseDrafts(): LyciumCourseEntry[] {
      return readJson<LyciumCourseEntry[]>(getLocalCourseDraftsStorageKey()) ?? [];
    },

    writeLocalCourseDrafts(courses: LyciumCourseEntry[]): void {
      writeJson(getLocalCourseDraftsStorageKey(), courses);
    },

    removeLocalCourseDraft(courseKey: string): void {
      const next = this.readLocalCourseDrafts().filter((course) => course.key !== courseKey);
      this.writeLocalCourseDrafts(next);
    },

    upsertLocalCourseDraft(course: LyciumCourseEntry): void {
      const current = this.readLocalCourseDrafts();
      const next = [course, ...current.filter((draft) => draft.key !== course.key)];
      this.writeLocalCourseDrafts(next);
    },

    readProgramArtifacts(): LyciumEvidenceArtifactSubmission[] {
      return readJson<LyciumEvidenceArtifactSubmission[]>(getProgramArtifactsStorageKey()) ?? [];
    },

    writeProgramArtifacts(artifacts: LyciumEvidenceArtifactSubmission[]): void {
      writeJson(getProgramArtifactsStorageKey(), artifacts);
    },

    upsertProgramArtifact(artifact: LyciumEvidenceArtifactSubmission): void {
      const current = this.readProgramArtifacts();
      const next = [artifact, ...current.filter((existing) => existing.id !== artifact.id)];
      this.writeProgramArtifacts(next);
    },

    removeProgramArtifact(artifactId: string): void {
      const next = this.readProgramArtifacts().filter((artifact) => artifact.id !== artifactId);
      this.writeProgramArtifacts(next);
    },

    readProgress(courseKey: string): LyciumProgressRecord | null {
      return readJson<LyciumProgressRecord>(getCourseProgressStorageKey(courseKey));
    },

    writeProgress(courseKey: string, progress: LyciumProgressRecord): void {
      writeJson(getCourseProgressStorageKey(courseKey), progress);
    },

    readBookmark(courseKey: string): LyciumBookmarkRecord | null {
      return readJson<LyciumBookmarkRecord>(getCourseBookmarkStorageKey(courseKey));
    },

    writeBookmark(courseKey: string, bookmark: LyciumBookmarkRecord): void {
      writeJson(getCourseBookmarkStorageKey(courseKey), bookmark);
    },

    readCourseFeedback(courseKey: string): LyciumCourseFeedbackRecord | null {
      return readJson<LyciumCourseFeedbackRecord>(getCourseFeedbackStorageKey(courseKey));
    },

    writeCourseFeedback(courseKey: string, feedback: LyciumCourseFeedbackRecord): void {
      writeJson(getCourseFeedbackStorageKey(courseKey), feedback);
    },

    readLearnerId(): number | null {
      const value = getLocalStorage()?.getItem("lycium-learner-id");
      return value ? Number(value) : null;
    },

    writeLearnerId(learnerId: string | number): void {
      getLocalStorage()?.setItem("lycium-learner-id", String(learnerId));
    },

    readThemeMode(): LyciumThemeMode | null {
      const value = getLocalStorage()?.getItem("lycium-theme-mode");
      return value === "light" || value === "dark" || value === "auto" ? value : null;
    },

    writeThemeMode(mode: LyciumThemeMode): void {
      getLocalStorage()?.setItem("lycium-theme-mode", mode);
    },

    readQuizProgress(courseKey: string, quizKey: string): LyciumQuizProgressRecord | null {
      return readJson<LyciumQuizProgressRecord>(getQuizProgressStorageKey(courseKey, quizKey));
    },

    writeQuizProgress(courseKey: string, quizKey: string, progress: LyciumQuizProgressRecord): void {
      writeJson(getQuizProgressStorageKey(courseKey, quizKey), progress);
    },

    readQuizMarkers(courseKey: string, quizKey: string): boolean[] | null {
      return readJson<boolean[]>(getQuizMarkerStorageKey(courseKey, quizKey));
    },

    writeQuizMarkers(courseKey: string, quizKey: string, markers: boolean[]): void {
      writeJson(getQuizMarkerStorageKey(courseKey, quizKey), markers);
    },

    removeQuizMarkers(courseKey: string, quizKey: string): void {
      getLocalStorage()?.removeItem(getQuizMarkerStorageKey(courseKey, quizKey));
    },

    readLessonNote(courseKey: string, sectionKey: string): string {
      return getLocalStorage()?.getItem(getLessonNoteStorageKey(courseKey, sectionKey)) ?? "";
    },

    writeLessonNote(courseKey: string, sectionKey: string, note: string, metadata?: LessonNoteMetadata): void {
      const local = getLocalStorage();
      const noteKey = metadata?.storageKey?.startsWith("lycium-lesson-note-") && !metadata.storageKey.endsWith(":metadata") ? metadata.storageKey : getLessonNoteStorageKey(courseKey, sectionKey);
      local?.setItem(noteKey, note);
      if (metadata) {
        const key = `${noteKey}:metadata`;
        const previous = normalizeLessonNoteMetadata(readJson<unknown>(key));
        writeJson(key, { ...previous, courseKey, sectionKey, ...metadata, storageKey: noteKey });
      }
    },

    readLessonNotes(): LessonNoteEntry[] {
      const local = getLocalStorage();
      if (!local) return [];
      const prefix = "lycium-lesson-note-";
      const entries: LessonNoteEntry[] = [];
      for (let index = 0; index < local.length; index += 1) {
        const key = local.key(index);
        if (!key?.startsWith(prefix) || key.endsWith(":metadata")) continue;
        const parts = key.slice(prefix.length).split("-");
        const courseKey = parts.shift() || "course";
        const sectionKey = parts.join("-") || "section";
        const metadata = normalizeLessonNoteMetadata(readJson<unknown>(`${key}:metadata`));
        const resolvedCourseKey = metadata.courseKey || courseKey;
        const resolvedSectionKey = metadata.sectionKey || sectionKey;
        const note = local.getItem(key) ?? "";
        if (!note.trim()) continue;
        entries.push({ courseKey: resolvedCourseKey, sectionKey: resolvedSectionKey, storageKey: key, note, courseTitle: metadata.courseTitle || `Course ${resolvedCourseKey}`, sectionTitle: metadata.sectionTitle || `Lesson ${resolvedSectionKey}`, format: metadata.format || "markdown", personal: metadata.personal === true });
      }
      return entries.sort((a, b) => a.courseTitle.localeCompare(b.courseTitle) || a.sectionTitle.localeCompare(b.sectionTitle));
    },

    readVideoProgress(courseKey: string, sectionKey: string, videoKey: string): LyciumVideoProgressRecord | null {
      return readJson<LyciumVideoProgressRecord>(getVideoProgressStorageKey(courseKey, sectionKey, videoKey));
    },

    writeVideoProgress(courseKey: string, sectionKey: string, videoKey: string, progress: LyciumVideoProgressRecord): void {
      writeJson(getVideoProgressStorageKey(courseKey, sectionKey, videoKey), progress);
    },
  };
}

export function createBrowserProgressRepository(): ProgressRepository {
  const storage = createBrowserStorageRepository();

  return {
    async getProgress(courseKey) {
      return storage.readProgress(courseKey);
    },

    async saveProgress(courseKey, progress) {
      storage.writeProgress(courseKey, progress);
    },
  };
}
