import type {
  LyciumAgentProviderRecord,
  LyciumBookmarkRecord,
  LyciumCourseData,
  LyciumCourseEntry,
  LyciumCourseFeedbackPayload,
  LyciumCourseFeedbackRecord,
  LyciumCourseHealthRecord,
  LyciumEvidenceArtifactSubmission,
  LyciumCourseGenerationExperiment,
  LyciumCourseGenerationJob,
  LyciumCourseGenerationRequest,
  LyciumGenerationInputArtifactReadResponse,
  LyciumGenerationInputFilePayload,
  LyciumCourseQualityReport,
  LyciumGeneratedCourseRecord,
  LyciumLocalSettings,
  LyciumProgram,
  LyciumProgressRecord,
  LyciumQuizProgressRecord,
  LyciumVideoProgressRecord,
  LyciumThemeMode,
  LibraryCitation,
  LibraryContentNode,
  LibraryEdition,
  LibraryPassage,
  LibraryPublication,
} from "@lycium/contracts";

export const DEFAULT_LYCIUM_API_BASE = "http://127.0.0.1:8000";

/** InfRing remains a deprecated compatibility runtime; Lycium does not depend on it. */
export type LyciumRuntimeMode = "local" | "cloud" | "static" | "infring";

export type CourseCardRecord = {
  key: string;
  title: string;
  shortDescription?: string;
  category?: string;
  tags?: string[];
  source: LyciumRuntimeMode;
  course?: LyciumCourseEntry;
};

export type CourseRepository = {
  listCourses(): Promise<CourseCardRecord[]>;
  getCourse(courseKeyOrSlug: string): Promise<LyciumCourseEntry | null>;
  getCourseSnapshot(courseKeyOrSlug: string): Promise<LyciumCourseData | null>;
};

export type ProgressRepository = {
  getProgress(courseKey: string): Promise<LyciumProgressRecord | null>;
  saveProgress(courseKey: string, progress: LyciumProgressRecord): Promise<void>;
};

export type GenerationRepository = {
  createCourseGenerationJob(request: LyciumCourseGenerationRequest): Promise<LyciumGeneratedCourseRecord>;
  getCourseQualityReport(courseId: string | number): Promise<LyciumCourseQualityReport>;
  publishCourse(courseId: string | number, payload?: { structure?: Record<string, unknown>; artifact_documents?: Record<string, unknown>; accessToken?: string }): Promise<LyciumGeneratedCourseRecord>;
};

export type LyciumRepositorySet = {
  mode: LyciumRuntimeMode;
  courses: CourseRepository;
  progress: ProgressRepository;
  generation?: GenerationRepository;
};

export type LibrarySearchFilters = { subject?: string; publicationId?: string; editionId?: string; includeHistorical?: boolean; offset?: number };
export type LibrarySearchHit = { publication: LibraryPublication; edition: LibraryEdition; node: LibraryContentNode; passage: LibraryPassage; score: number; matchedTerms: string[]; snippet?: string };
export type LibraryRepository = {
  listPublications(filters?: LibrarySearchFilters): Promise<LibraryPublication[]>;
  getPublication(publicationId: string): Promise<LibraryPublication | null>;
  listEditions(publicationId: string): Promise<LibraryEdition[]>;
  listEditionsForPublications(publicationIds: string[]): Promise<Record<string, LibraryEdition[]>>;
  getTableOfContents(editionId: string): Promise<LibraryContentNode[]>;
  getSection(sectionId: string): Promise<LibraryContentNode | null>;
  getPassage(passageId: string): Promise<LibraryPassage | null>;
  searchLibrary(query: string, filters?: LibrarySearchFilters, limit?: number): Promise<LibrarySearchHit[]>;
  searchPublication(editionId: string, query: string, limit?: number, offset?: number): Promise<LibrarySearchHit[]>;
  getRelatedAssets(contentNodeId: string): Promise<LibraryEdition["assets"]>;
  resolveCitation(nodeId: string, passageId?: string, editionId?: string): Promise<LibraryCitation | null>;
};

export type LyciumRuntimeConfig = {
  mode: LyciumRuntimeMode;
  apiBaseUrl: string;
  catalogUrl?: string;
  courseBaseUrl?: string;
  headers?: HeadersInit | (() => HeadersInit);
};

export type LyciumRuntimeConfigInput = {
  mode?: string | null;
  apiBaseUrl?: string | null;
  catalogUrl?: string | null;
  courseBaseUrl?: string | null;
  headers?: HeadersInit | (() => HeadersInit);
};

export type JsonCourseCatalogItem = {
  key: string;
  title: string;
  shortDescription?: string;
  category?: string;
  tags?: string[];
  courseUrl?: string;
  course?: LyciumCourseData;
};

export type JsonCourseCatalog = {
  courses: JsonCourseCatalogItem[];
};

export type JsonCourseRepositoryOptions = {
  catalogUrl: string;
  courseBaseUrl?: string;
  mode?: LyciumRuntimeMode;
};

export type HttpRepositoryOptions = {
  baseUrl: string;
  mode: Exclude<LyciumRuntimeMode, "static">;
  catalogPath?: string;
  coursePath?: (courseKeyOrSlug: string) => string;
  progressPath?: (courseKey: string) => string;
  generationPath?: string;
  headers?: HeadersInit | (() => HeadersInit);
};

export type LocalCompletionMirrorPayload = {
  course_key: string;
  course_title?: string | null;
  section_id?: string | null;
  completed_section_ids: string[];
  section_statuses: Record<string, string>;
};

export type SnapshotProgressPayload = {
  learner_id: number;
  section_id: string;
  completion_state: string;
  mastery_score?: number;
  event_type?: string;
  event_payload?: Record<string, unknown>;
};

export type CreateLearnerPayload = {
  name: string;
  goal: string;
  level: string;
  preferences?: Record<string, unknown>;
};

export type LyciumLearnerRecord = {
  id: string | number;
  [key: string]: unknown;
};

export type LyciumGeneratedProgramRecord = {
  id: string | number;
  learner_id?: string | number | null;
  title: string;
  goal: string;
  level?: string | null;
  status: string;
  structure: {
    program?: LyciumProgram;
    [key: string]: unknown;
  };
  created_at?: string;
  updated_at?: string;
};

export type LocalSettingsPayload = {
  provider_id: string;
  agent_api_key: string;
};

export type LocalActiveKeyPayload = {
  key_id: string;
};

export type LocalKeyModelPayload = {
  key_id: string;
  model: string;
};

export type LocalVerifyKeyPayload = {
  key_id: string;
};

export type SourceGapResumePayload = {
  source_urls: string[];
  model?: string | null;
  source_packet_id?: string | number | null;
  source_packet?: Record<string, unknown> | null;
  input_artifacts?: Record<string, unknown>[];
};

export type SectionRegenerationPayload = {
  module_id: string;
  section_id: string;
  learner_id?: number | null;
  model?: string | null;
  feedback?: string | null;
  positive_feedback?: string[];
  negative_feedback?: string[];
  new_source_urls?: string[];
  bad_source_ids?: string[];
  fork_if_read_only?: boolean;
};

export type LyciumLocalStorageStatus = {
  local_data_dir: string;
  schema_version: number;
  target_schema_version: number;
  backup_count: number;
  latest_backup_path?: string | null;
  json_error_count: number;
  json_errors: string[];
  repair_warning_count: number;
  repair_warnings: Array<{
    path?: string;
    error?: string;
    action?: string;
    backupPath?: string | null;
    createdAt?: string;
  }>;
  directories: Array<{
    name: string;
    path: string;
    exists: boolean;
    file_count: number;
    byte_count: number;
    description?: string | null;
  }>;
};

export type LyciumLocalDataExport = {
  format: "lycium-local-data-export-v1";
  exported_at: string;
  local_data_dir: string;
  schema_version: number;
  include_secrets: boolean;
  file_count: number;
  files: Array<{ path: string; payload: unknown }>;
  errors: string[];
};

export type LyciumLocalDataBackup = {
  path: string;
  created_at: string;
  file_count: number;
  byte_count: number;
  include_secrets: boolean;
  errors: string[];
};

export type LyciumGenerationRunEvent = {
  id: number;
  generation_run_id: number;
  event_type: string;
  stage?: string | null;
  status?: string | null;
  message?: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export type LyciumGenerationRun = {
  id: number;
  job_id?: number | null;
  course_snapshot_id?: number | null;
  run_type: string;
  status: "running" | "completed" | "failed";
  prompt: string;
  provider_id?: string | null;
  model?: string | null;
  progress: number;
  current_stage?: string | null;
  message?: string | null;
  request_payload: Record<string, unknown>;
  result_summary: Record<string, unknown>;
  trace: Record<string, unknown>;
  events: LyciumGenerationRunEvent[];
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
};

export type LyciumGenerationEvalSummary = {
  scenarioCount: number;
  passedCount: number;
  needsReviewCount: number;
  failedCount: number;
  averageScore: number;
  minimumScore: number;
};

export type LyciumGenerationEvalScenarioTrend = {
  scenarioId: string;
  scenarioLabel?: string | null;
  status?: string | null;
  previousStatus?: string | null;
  score: number;
  previousScore?: number | null;
  scoreDelta?: number | null;
};

export type LyciumGenerationEvalTrend = {
  kind: string;
  schemaVersion: number;
  runCount: number;
  latestRunId?: string | null;
  previousRunId?: string | null;
  latestSummary: Partial<LyciumGenerationEvalSummary>;
  scenarioTrends: LyciumGenerationEvalScenarioTrend[];
};

export type LyciumGenerationEvalReportSet = {
  runs: Array<Record<string, unknown>>;
  trend: LyciumGenerationEvalTrend;
};

export type LyciumLocalApi = {
  listRemoteCourses(limit?: number, status?: string): Promise<LyciumGeneratedCourseRecord[]>;
  listRemotePrograms(limit?: number, learnerId?: string | number | null): Promise<LyciumGeneratedProgramRecord[]>;
  generateCourse(request: LyciumCourseGenerationRequest): Promise<LyciumGeneratedCourseRecord>;
  experimentCourseGeneration(request: LyciumCourseGenerationRequest): Promise<LyciumCourseGenerationExperiment>;
  experimentStagedCourseGeneration(request: LyciumCourseGenerationRequest): Promise<LyciumCourseGenerationExperiment>;
  readGenerationInputFiles(files: LyciumGenerationInputFilePayload[]): Promise<LyciumGenerationInputArtifactReadResponse>;
  createCourseGenerationJob(request: LyciumCourseGenerationRequest): Promise<LyciumCourseGenerationJob>;
  getCourseGenerationJob(jobId: string | number): Promise<LyciumCourseGenerationJob>;
  resumeCourseGenerationJob(jobId: string | number): Promise<LyciumCourseGenerationJob>;
  listGenerationRuns(options?: { status?: string; limit?: number }): Promise<LyciumGenerationRun[]>;
  loadGenerationEvalTrend(options?: { limit?: number }): Promise<LyciumGenerationEvalReportSet>;
  getGenerationRun(runId: string | number): Promise<LyciumGenerationRun>;
  resumeGenerationRun(runId: string | number): Promise<LyciumCourseGenerationJob>;
  resumeCourseSourceGaps(courseId: string | number, payload: SourceGapResumePayload): Promise<LyciumCourseGenerationJob>;
  regenerateCourseSection(courseId: string | number, payload: SectionRegenerationPayload): Promise<LyciumGeneratedCourseRecord>;
  getCourseQualityReport(courseId: string | number): Promise<LyciumCourseQualityReport>;
  publishCourse(courseId: string | number, payload?: { structure?: Record<string, unknown>; artifact_documents?: Record<string, unknown>; accessToken?: string }): Promise<LyciumGeneratedCourseRecord>;
  createLearner(payload: CreateLearnerPayload): Promise<LyciumLearnerRecord>;
  mirrorCompletion(payload: LocalCompletionMirrorPayload): Promise<void>;
  loadCompletion(courseKey: string): Promise<unknown>;
  saveBookmark(bookmark: LyciumBookmarkRecord): Promise<void>;
  loadBookmark(courseKey: string): Promise<LyciumBookmarkRecord | null>;
  saveCourseFeedback(payload: LyciumCourseFeedbackPayload): Promise<LyciumCourseFeedbackRecord>;
  loadCourseFeedback(courseKey: string): Promise<LyciumCourseFeedbackRecord | null>;
  loadCourseHealth(courseKey: string): Promise<LyciumCourseHealthRecord | null>;
  saveSnapshotProgress(snapshotId: number, payload: SnapshotProgressPayload): Promise<void>;
  loadAgentProviders(): Promise<LyciumAgentProviderRecord[]>;
  loadLocalStorageStatus(): Promise<LyciumLocalStorageStatus>;
  exportLocalData(includeSecrets?: boolean): Promise<LyciumLocalDataExport>;
  createLocalBackup(includeSecrets?: boolean): Promise<LyciumLocalDataBackup>;
  loadSettings(): Promise<LyciumLocalSettings>;
  saveSettings(payload: LocalSettingsPayload): Promise<LyciumLocalSettings>;
  activateAgentKey(payload: LocalActiveKeyPayload): Promise<LyciumLocalSettings>;
  updateAgentKeyModel(payload: LocalKeyModelPayload): Promise<LyciumLocalSettings>;
  verifyAgentKey(payload: LocalVerifyKeyPayload): Promise<LyciumLocalSettings>;
  deleteAgentKey(keyId: string): Promise<LyciumLocalSettings>;
};

export type {
  LyciumAgentProviderRecord,
  LyciumBookmarkRecord,
  LyciumCourseData,
  LyciumCourseEntry,
  LyciumCourseFeedbackPayload,
  LyciumCourseFeedbackRecord,
  LyciumCourseHealthRecord,
  LyciumEvidenceArtifactSubmission,
  LyciumCourseGenerationExperiment,
  LyciumCourseGenerationJob,
  LyciumCourseGenerationRequest,
  LyciumGenerationInputArtifactReadResponse,
  LyciumGenerationInputFilePayload,
  LyciumCourseQualityReport,
  LyciumGeneratedCourseRecord,
  LyciumLocalSettings,
  LyciumProgressRecord,
  LyciumQuizProgressRecord,
  LyciumVideoProgressRecord,
  LyciumThemeMode,
};
