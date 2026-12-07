import type { FormEvent,MouseEvent } from "react";
import type { LyciumProgram,LyciumRequirementGroup } from "@lycium/contracts";
import type { CourseEntry,SupabaseCourseSession } from "../../courseTypes";
import {
type CatalogViewLevel
} from "./catalogUtils";
import type { CatalogSelectionMode } from "../../utils/catalogSelection";

export type CourseAuthoringAuth = {
  session: SupabaseCourseSession | null;
  message: string;
  busy: boolean;
  sendSignInLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export type CourseCatalogProps = {
  studioMode?: boolean;
  isLoadingCourses?: boolean;
  courses: CourseEntry[];
  programs: LyciumProgram[];
  catalogView: "programs" | "courses" | null;
  catalogProgramId: string | null;
  catalogClusterId: string | null;
  prompt: string;
  level: string;
  canCreateCourse: boolean;
  aiLockedReason: string;
  generateStatus: "idle" | "loading" | "error" | "success";
  generateMessage: string;
  generateProgress: number;
  generateTitle: string;
  onPromptChange: (value: string) => void;
  onLevelChange: (value: string) => void;
  onGenerateCourse: (
    event: FormEvent<HTMLFormElement>,
    sourceLinks: string[],
    classification: { category: string; department: string },
    sourceFiles: File[],
  ) => void;
  onRetryGenerateCourse: () => void;
  onOpenCourse: (course: CourseEntry) => void;
  onQueueCourseSourceGap: (course: CourseEntry, gapId: string, url: string, description: string) => void;
  onResumeCourseSourceGap: (course: CourseEntry, gapId: string, url: string, description: string, files: File[]) => void;
  onCatalogDrilldown: (
    viewLevel: CatalogViewLevel,
    program?: LyciumProgram | null,
    cluster?: LyciumRequirementGroup | null,
  ) => void;
  catalogSelectionMode: CatalogSelectionMode;
  programEditor: {
    editor: {
      isOpen: boolean;
      kind: "program" | "cluster";
      mode: "create" | "edit";
      title: string;
      description: string;
      programId: string | null;
      clusterId: string | null;
    };
    selectedProgram: LyciumProgram | null;
    selectedCluster: LyciumRequirementGroup | null;
    confirmDeleteOpen: boolean;
    openCreateProgramEditor: () => void;
    openEditProgramEditor: (program: LyciumProgram) => void;
    openCreateClusterEditor: (program: LyciumProgram | null) => void;
    openEditClusterEditor: (program: LyciumProgram, cluster: LyciumRequirementGroup) => void;
    setTitle: (value: string) => void;
    setDescription: (value: string) => void;
    saveEditor: () => { program: LyciumProgram; cluster: LyciumRequirementGroup | null } | null;
    closeEditor: () => void;
    setConfirmDeleteOpen: (open: boolean) => void;
    deleteEditorTarget: () => void;
  };
  onStartProgramSelection: (programId: string) => void;
  onStartClusterSelection: (programId: string, clusterId: string) => void;
  onToggleProgramClusterSelection: (programId: string, clusterId: string) => void;
  onToggleClusterCourseSelection: (courseKey: string) => void;
  onCommitCatalogSelection: () => void;
  onCancelCatalogSelection: () => void;
  onPublishCourse: (course: CourseEntry) => void;
  onForkCourse: (course: CourseEntry) => void;
  onCreateManualCourse: () => void;
  onDeleteCourseDraft: (course: CourseEntry) => void;
  onExportCourseDraft: (course: CourseEntry) => void;
  onImportCourseDraft: (file: File) => Promise<void>;
  onResetCourseDraft: (course: CourseEntry) => void;
  publishingCourseKey: string | null;
  onOpenSettings: (event?: MouseEvent<HTMLAnchorElement>) => void;
  courseAuthoringAuth?: CourseAuthoringAuth;
};
