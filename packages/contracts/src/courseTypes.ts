import type {
LyciumCourseEditHistoryEntry,
LyciumCourseEditPolicy,
LyciumCourseSnapshotLifecycle,
} from "./courseEditTypes";
import type {
LyciumCourseGenerationReadiness,
LyciumCourseSourceCoveragePolicy,
LyciumCourseSourceGap,
LyciumCourseSourceGapSuggestion,
} from "./courseSourceGapTypes";
import type { LyciumCourseHealthRecord } from "./courseFeedbackTypes";

export const LYCIUM_COURSE_CONTRACT_VERSION = "0.1.0" as const;

export type LyciumPageType = "learn" | "apply";
export type LyciumEducationalExperience = "lecture" | "assignment" | "assessment";
export type LyciumSectionType = LyciumEducationalExperience | "lesson" | "summary" | string;

export type LyciumSourceRecord = {
  id: string;
  type?: string;
  title?: string;
  url?: string;
  embedUrl?: string;
  localPath?: string;
  usedByCourseIds?: string[];
  usedByCourseTitles?: string[];
  [key: string]: unknown;
};

export type LyciumCoursePrerequisite = {
  type: "course" | "competency" | "assessment" | "program" | "external";
  id?: string;
  title?: string;
  courseId?: string;
  competencyId?: string;
  assessmentId?: string;
  programId?: string;
  required?: boolean;
  minimumMasteryPercent?: number;
  rationale?: string;
};

export type LyciumCourseEquivalency = {
  institution?: string;
  department?: string;
  courseCode?: string;
  title: string;
  url?: string;
  catalogYear?: string;
  notes?: string;
};

export type LyciumConcept = {
  name?: string;
  title?: string;
  description?: string;
  sourceIds?: string[];
  sourceSectionId?: string;
};

export type LyciumQuizQuestion = {
  question?: string;
  options?: string[];
  answer?: number;
  answers?: number[];
  timed?: "t" | "f" | boolean;
};

export type LyciumProjectRubricLevel = {
  label?: string;
  description?: string;
  points?: number | string;
};

export type LyciumProjectRubricCriterion = {
  id?: string;
  title?: string;
  criterion?: string;
  description?: string;
  points?: number | string;
  levels?: LyciumProjectRubricLevel[];
};

export type LyciumProjectRubric = {
  id?: string;
  title?: string;
  criteria?: LyciumProjectRubricCriterion[];
};

export type LyciumProjectSubmissionPolicy = {
  acceptedTypes?: string[];
  acceptedFileTypes?: string[];
  instructions?: string;
  maxFiles?: number;
  maxFileSizeMb?: number;
};

export type LyciumProjectGraderWorkflow = {
  grader?: "agent" | "admin" | "human" | string;
  rubricId?: string;
  status?: "ready" | "queued" | "graded" | "needs_review" | string;
  allowedContext?: string[];
  feedbackPolicy?: string;
};

export type LyciumWorkedExampleStep = {
  explanation?: string;
  equation?: string;
  equations?: string[];
};

export type LyciumVideoClip = {
  startSeconds?: number | string;
  endSeconds?: number | string;
  start?: number | string;
  end?: number | string;
};

export type LyciumVideoCaptionTrack = {
  src: string;
  label: string;
  language: string;
  default?: boolean;
};

export type LyciumCourseBlock = {
  type: string;
  /** Native Lycium component embedded in a course lesson. */
  toolId?: "atom-studio" | "periodic-table" | "element-lookup" | "scientific-calculator";
  assistance?: "guided" | "independent" | "assessment";
  initialDocument?: unknown;
  presentationRef?: string;
  /** Immutable revision of the independently stored presentation referenced by this course version. */
  presentationVersion?: number;
  /** Legacy inline presentation snapshot; new published courses omit it after artifact persistence. */
  presentationDocument?: unknown;
  /** Stable identity of a standalone assessment artifact. */
  assessmentRef?: string;
  /** Immutable revision of the independently stored assessment referenced by this course version. */
  assessmentVersion?: number;
  /** Legacy inline assessment snapshot or transient quality-evaluation input; new published courses omit it. */
  assessmentDocument?: unknown;
  slideIndices?: number[];
  /** Optional expression to prefill when the lesson's Quick Tools calculator is opened. */
  utilityInitialInput?: string;
  title?: string;
  value?: string;
  url?: string;
  src?: string;
  imageUrl?: string;
  alt?: string;
  caption?: string;
  credit?: string;
  license?: string;
  generatedBy?: string;
  clip?: LyciumVideoClip;
  transcript?: string;
  transcriptUrl?: string;
  captionTracks?: LyciumVideoCaptionTrack[];
  startSeconds?: number | string;
  endSeconds?: number | string;
  start_seconds?: number | string;
  end_seconds?: number | string;
  sourceIds?: string[];
  concepts?: LyciumConcept[];
  question?: string;
  questions?: LyciumQuizQuestion[];
  questionBank?: unknown;
  question_bank?: unknown;
  questionsPerAttempt?: number | string;
  questions_per_attempt?: number | string;
  questionCount?: number | string;
  question_count?: number | string;
  options?: string[];
  answer?: number;
  answers?: number[];
  name?: string;
  description?: string;
  equation?: string;
  equations?: string[];
  notation?: string;
  problem?: string;
  given?: string[];
  find?: string[];
  steps?: LyciumWorkedExampleStep[];
  workedAnswer?: string;
  check?: string;
  checks?: string[];
  timed?: "t" | "f" | boolean;
  maxAttempts?: number | string;
  max_attempts?: number | string;
  attemptLimit?: number | string;
  attempt_limit?: number | string;
  timeLimit?: number | string;
  time_limit?: number | string;
  timeLimitSeconds?: number | string;
  time_limit_seconds?: number | string;
  passPercentage?: number | string;
  pass_percentage?: number | string;
  passPercent?: number | string;
  pass_percent?: number | string;
  showAnswers?: boolean | string;
  show_answers?: boolean | string;
  showCorrectAnswers?: boolean | string;
  show_correct_answers?: boolean | string;
  instructions?: string;
  artifactType?: string;
  requiredEvidence?: string[];
  rubric?: LyciumProjectRubric | LyciumProjectRubricCriterion[];
  submission?: LyciumProjectSubmissionPolicy;
  graderWorkflow?: LyciumProjectGraderWorkflow;
};

export type LyciumCourseCitation = {
  id?: string;
  sourceId?: string;
  source_id?: string | number;
  title?: string;
  url?: string;
  sourceIds?: string[];
  [key: string]: unknown;
};

export type LyciumCourseSection = {
  id: string;
  title: string;
  content: LyciumCourseBlock[];
  sourceIds?: string[];
  citations?: LyciumCourseCitation[];
  pageType?: LyciumPageType;
  sectionType?: LyciumSectionType;
  estimatedMinutes?: number;
  estimatedHours?: number;
  metadata?: Record<string, unknown>;
};

export type LyciumCourseModule = {
  id: string;
  title: string;
  sections: LyciumCourseSection[];
  sourceIds?: string[];
  estimatedMinutes?: number;
  estimatedHours?: number;
};

export type LyciumCourseData = {
  title: string;
  shortDescription?: string;
  difficultyLevel?: string;
  category?: string;
  department?: string;
  tags?: string[];
  learningTypes?: string[];
  estimatedMinutes?: number;
  estimatedHours?: number;
  courseEquivalencies?: LyciumCourseEquivalency[];
  orderMandatory?: boolean;
  prerequisites?: LyciumCoursePrerequisite[];
  sourceIds?: string[];
  sourceRecords?: LyciumSourceRecord[] | Record<string, LyciumSourceRecord | Record<string, unknown>>;
  metadata?: {
    pacingLabel?: "Module" | "Week" | string;
    editPolicy?: LyciumCourseEditPolicy;
    snapshotLifecycle?: LyciumCourseSnapshotLifecycle;
    editHistory?: LyciumCourseEditHistoryEntry[];
    courseHealth?: LyciumCourseHealthRecord;
    sourceGaps?: LyciumCourseSourceGap[];
    sourceCoveragePolicy?: LyciumCourseSourceCoveragePolicy;
    sourceGapSuggestions?: LyciumCourseSourceGapSuggestion[];
    generationReadiness?: LyciumCourseGenerationReadiness | null;
    [key: string]: unknown;
  };
  modules: LyciumCourseModule[];
};

export type LyciumCourseEntry = {
  key: string;
  title: string;
  data: LyciumCourseData;
  snapshotId?: number;
  courseVersion?: number;
  source: "local" | "remote" | string;
  status?: LyciumCourseLifecycleStatus;
  generation_trace?: Record<string, unknown>;
  qualityReport?: LyciumCourseQualityReport | null;
};

export type LyciumCourseLifecycleStatus =
  | "draft"
  | "generated"
  | "validating"
  | "needs_sources"
  | "needs_revision"
  | "ready_for_review"
  | "published"
  | "archived"
  | "failed";

export type LyciumCourseQualityGate = "generation" | "review" | "publish";

export type LyciumCourseGenerationGateStatus = "passed" | "needs_review" | "failed";

export type LyciumCourseGenerationGateIssue = {
  severity: "warning" | "error";
  message: string;
  location?: string | null;
};

export type LyciumCourseGenerationGateResult = {
  gate: string;
  status: LyciumCourseGenerationGateStatus;
  summary: string;
  artifacts: Record<string, unknown>;
  issues: LyciumCourseGenerationGateIssue[];
};

export type LyciumCourseGenerationWorkflowReport = {
  workflowVersion: string;
  status: LyciumCourseGenerationGateStatus;
  checkedAt: string;
  gates: LyciumCourseGenerationGateResult[];
  metrics: Record<string, number>;
};

export type LyciumCourseQualityReport = {
  gate: LyciumCourseQualityGate;
  passed: boolean;
  score: number;
  errors: string[];
  warnings: string[];
  metrics: Record<string, number>;
  evals?: LyciumCourseQualityEvalSuite;
  workflow?: LyciumCourseGenerationWorkflowReport;
  checkedAt: string;
  contractVersion?: string;
};

export type LyciumCourseQualityEvalFinding = {
  severity: "warning" | "error";
  message: string;
  location?: string | null;
};

export type LyciumCourseQualityEvalDimension = {
  key: string;
  label: string;
  weight: number;
  score: number;
  status: LyciumCourseGenerationGateStatus;
  findings: LyciumCourseQualityEvalFinding[];
  metrics: Record<string, number>;
};

export type LyciumCourseQualityEvalSuite = {
  evalVersion: string;
  status: LyciumCourseGenerationGateStatus;
  overallScore: number;
  dimensions: LyciumCourseQualityEvalDimension[];
  recommendations: string[];
  metrics: Record<string, number>;
};

export type LyciumSourceRecordLike = {
  id?: unknown;
};

export type LyciumCourseValidationOptions = {
  centralSourceRecords?: ReadonlyArray<LyciumSourceRecordLike>;
  requireSources?: boolean;
};

export type LyciumCourseValidationResult = {
  valid: boolean;
  errors: string[];
};

export type LearningBlockType = LyciumCourseBlock["type"];
export type SourceReference = LyciumSourceRecord;
export type LearningBlock = LyciumCourseBlock;
export type CourseSection = LyciumCourseSection;
export type CourseSnapshot = LyciumCourseData;

export type LyciumSectionStatus = "completed" | "locked" | "seen" | "timed";

export type LyciumProgressRecord = {
  completedSectionIds: string[];
  sectionStatuses: Record<string, LyciumSectionStatus>;
  lastVisitedSectionId?: string | null;
};

export type LyciumBookmarkRecord = {
  course_key?: string;
  course_title?: string | null;
  section_id?: string | null;
  section_title?: string | null;
  path?: string | null;
};

export type * from "./courseGenerationTypes";

export type LyciumQuizAttemptOrderItem = {
  questionIndex: number;
  optionOrder: number[];
};

export type LyciumQuizAttemptHistoryItem = {
  attemptId?: string;
  attemptNumber: number;
  elapsedSeconds: number;
  scorePercentage: number;
  correctCount?: number;
  totalQuestions?: number;
  submittedAt: string;
  attemptOrder?: LyciumQuizAttemptOrderItem[];
  selectedByQuestion?: number[][];
  questionCorrectness?: boolean[];
  unsureByQuestion?: boolean[];
};

export type LyciumQuizProgressRecord = {
  startedAt?: string;
  submittedAt?: string;
  submitted?: boolean;
  attemptStarted?: boolean;
  attemptCount?: number;
  attemptHistory?: LyciumQuizAttemptHistoryItem[];
  elapsedSeconds?: number;
  selectedByQuestion?: number[][];
  questionCorrectness?: boolean[];
  attemptOrder?: LyciumQuizAttemptOrderItem[];
  attemptSignature?: string;
  previousAttemptSignature?: string;
  unsureByQuestion?: boolean[];
  questionView?: "single" | "all";
  currentQuestionIndex?: number;
};

export type LyciumVideoProgressRecord = {
  positionSeconds: number;
  durationSeconds?: number | null;
  updatedAt: string;
};
