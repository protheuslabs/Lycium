import type {
  LyciumCourseBlock,
  LyciumCourseData,
  LyciumCourseEditHistoryEntry,
  LyciumCourseEditPolicy,
  LyciumCourseGenerationReadiness,
  LyciumCourseEntry,
  LyciumCourseSourceCoveragePolicy,
  LyciumCourseSourceGap,
  LyciumCourseSourceGapSuggestion,
  LyciumCourseModule,
  LyciumCourseSection,
  LyciumCourseSnapshotLifecycle,
  LyciumAgentKeyRecord,
  LyciumAgentModelRecord,
  LyciumAgentProviderRecord,
  LyciumBookmarkRecord,
  LyciumProgressRecord,
  LyciumSectionStatus,
  LyciumThemeMode,
} from "@lycium/contracts";

export type CourseBlock = LyciumCourseBlock;
export type CourseSection = LyciumCourseSection;
export type CourseModule = LyciumCourseModule;
export type CourseData = LyciumCourseData;
export type {
  LyciumCourseEditHistoryEntry,
  LyciumCourseEditPolicy,
  LyciumCourseGenerationReadiness,
  LyciumCourseSnapshotLifecycle,
  LyciumCourseSourceCoveragePolicy,
  LyciumCourseSourceGap,
  LyciumCourseSourceGapSuggestion,
};

export type CourseEntry = Omit<LyciumCourseEntry, "source"> & {
  source: "local" | "remote";
};

export type SupabaseCourseSession = {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type LyciumAccountAuth = {
  session: SupabaseCourseSession | null;
  message: string;
  busy: boolean;
  restoring: boolean;
  recoveryPending: boolean;
  sendSignInLink: (email: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

export type AgentModelRecord = LyciumAgentModelRecord;
export type AgentProviderRecord = LyciumAgentProviderRecord;
export type AgentKeyRecord = LyciumAgentKeyRecord;
export type ThemeMode = LyciumThemeMode;
export type CourseBookmarkRecord = LyciumBookmarkRecord;
export type SectionStatus = LyciumSectionStatus;
export type CourseProgressRecord = LyciumProgressRecord;

export type RouteInfo = {
  kind: "landing" | "learning" | "home" | "course" | "settings" | "program" | "studio" | "tools" | "practice" | "assessments" | "library" | "directory";
  courseSlug: string | null;
  unitSlug: string | null;
  catalogView?: "programs" | "courses" | null;
  programSlug?: string | null;
  clusterSlug?: string | null;
  hostedCourseId?: string | null;
};
