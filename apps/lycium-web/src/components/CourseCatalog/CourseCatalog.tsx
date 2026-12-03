import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FormEvent, MouseEvent } from "react";
import type { LyciumProgram, LyciumRequirementGroup } from "@lycium/contracts";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import CatalogDiscoveryHeader from "./CatalogDiscoveryHeader";
import type { CourseEntry } from "../../courseTypes";
import CatalogCourseGrid from "./CatalogCourseGrid";
import CatalogPagination from "./CatalogPagination";
import CatalogPathRow from "./CatalogPathRow";
import CatalogProgramShowcase from "./CatalogProgramShowcase";
import CatalogRequirementRows from "./CatalogRequirementRows";
import CatalogToolbar from "./CatalogToolbar";
import CourseInfoModal from "./CourseInfoModal";
import CreateCourseModal from "./CreateCourseModal";
import CourseSourceGapModal from "./CourseSourceGapModal";
import ProgramStructureEditorModal from "./ProgramStructureEditorModal";
import {
  CATALOG_COURSE_CARD_MIN_WIDTH,
  CATALOG_DESKTOP_ROWS_PER_PAGE,
  CATALOG_LEVEL_OPTIONS,
  CATALOG_MOBILE_ROWS_PER_PAGE,
  type CatalogViewLevel,
  canCreateEntityInCatalogScope,
  getGeneratingCourseTitle,
} from "./catalogUtils";
import { useCatalogControls } from "./useCatalogControls";
import { useCreateCourseModal } from "./useCreateCourseModal";
import type { CatalogSelectionMode } from "../../utils/catalogSelection";
import type { SupabaseCourseSession } from "../../courseData/supabaseCourseAuth";

type CourseAuthoringAuth = {
  session: SupabaseCourseSession | null;
  message: string;
  busy: boolean;
  sendSignInLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

type CourseCatalogProps = {
  studioMode?: boolean;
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

export default function CourseCatalog({
  studioMode = false,
  courses,
  programs,
  catalogView,
  catalogProgramId,
  catalogClusterId,
  prompt,
  level,
  canCreateCourse,
  aiLockedReason,
  generateStatus,
  generateMessage,
  generateProgress,
  generateTitle,
  onPromptChange,
  onLevelChange,
  onGenerateCourse,
  onRetryGenerateCourse,
  onOpenCourse,
  onQueueCourseSourceGap,
  onResumeCourseSourceGap,
  onCatalogDrilldown,
  catalogSelectionMode,
  programEditor,
  onStartProgramSelection,
  onStartClusterSelection,
  onToggleProgramClusterSelection,
  onToggleClusterCourseSelection,
  onCommitCatalogSelection,
  onCancelCatalogSelection,
  onPublishCourse,
  onForkCourse,
  onCreateManualCourse,
  onDeleteCourseDraft,
  onExportCourseDraft,
  onImportCourseDraft,
  onResetCourseDraft,
  publishingCourseKey,
  onOpenSettings,
  courseAuthoringAuth,
}: CourseCatalogProps) {
  const [infoCourse, setInfoCourse] = useState<CourseEntry | null>(null);
  const [authorEmail, setAuthorEmail] = useState("");
  const [authorAuthError, setAuthorAuthError] = useState("");
  const [courseLayout, setCourseLayout] = useState<"grid" | "list">("grid");
  const [sourceGapCourse, setSourceGapCourse] = useState<CourseEntry | null>(null);
  const [coursesPerPage, setCoursesPerPage] = useState(CATALOG_DESKTOP_ROWS_PER_PAGE * 4);
  const courseGridRef = useRef<HTMLDivElement | null>(null);
  const shouldShowGenerationTile = generateStatus === "loading" || generateStatus === "error";
  const generatingCourseTitle = getGeneratingCourseTitle(generateTitle);
  const catalogControls = useCatalogControls({
    studioMode,
    courses,
    programs,
    catalogView,
    catalogProgramId,
    catalogClusterId,
    onCatalogDrilldown,
    selectionMode: catalogSelectionMode,
  });
  const createCourseModal = useCreateCourseModal({ canCreateCourse, onGenerateCourse, onCreateManualCourse });
  const isProgramSelectionMode = catalogSelectionMode?.kind === "program";
  const isClusterSelectionMode = catalogSelectionMode?.kind === "cluster";
  const isSelectionMode = Boolean(catalogSelectionMode);
  const canCreateInScope = canCreateEntityInCatalogScope(
    catalogControls.catalogViewLevel,
    catalogControls.selectedProgram,
    catalogControls.selectedCluster,
  );
  const primaryActionLabel = isProgramSelectionMode
    ? "Add clusters"
    : isClusterSelectionMode
      ? "Add courses"
      : catalogControls.catalogViewLevel === "programs"
        ? "Create program"
        : catalogControls.catalogViewLevel === "clusters"
          ? "Create cluster"
          : "Create";
  const primaryActionDisabled =
    isProgramSelectionMode
      ? catalogSelectionMode.selectedClusterKeys.length === 0
      : isClusterSelectionMode
        ? catalogSelectionMode.selectedCourseKeys.length === 0
        : !canCreateInScope;
  const showContextAction =
    !isSelectionMode &&
    (
      (catalogControls.catalogViewLevel === "clusters" && catalogControls.selectedProgram?.reviewStatus === "draft") ||
      (
        catalogControls.catalogViewLevel === "courses" &&
        catalogControls.selectedProgram?.reviewStatus === "draft" &&
        Boolean(catalogControls.selectedCluster)
      )
    );
  const contextActionLabel =
    catalogControls.catalogViewLevel === "courses" && catalogControls.selectedCluster
      ? "Edit cluster"
      : "Edit program";
  const shouldShowCatalogPath =
    Boolean(catalogControls.selectedProgram) &&
    !isProgramSelectionMode &&
    (
      catalogControls.catalogViewLevel === "clusters" ||
      Boolean(catalogControls.selectedCluster) ||
      isClusterSelectionMode
    );

  const totalCatalogPages = Math.max(1, Math.ceil(catalogControls.visibleCourses.length / coursesPerPage));
  const activeCatalogPage = Math.min(catalogControls.catalogPage, totalCatalogPages);
  const catalogPageStartIndex = (activeCatalogPage - 1) * coursesPerPage;
  const catalogPageCourses = catalogControls.visibleCourses.slice(
    catalogPageStartIndex,
    catalogPageStartIndex + coursesPerPage,
  );
  const firstVisibleResult = catalogControls.visibleCourses.length === 0 ? 0 : catalogPageStartIndex + 1;
  const lastVisibleResult = Math.min(catalogPageStartIndex + coursesPerPage, catalogControls.visibleCourses.length);
  const shouldShowCatalogPagination = catalogControls.visibleCourses.length > coursesPerPage;


  useEffect(() => {
    if (catalogControls.catalogViewLevel !== "courses") {
      return;
    }
    const grid = courseGridRef.current;
    if (!grid) {
      return;
    }

    const updateCoursesPerPage = () => {
      const gridStyle = getComputedStyle(grid);
      const gridWidth = grid.clientWidth;
      const gap = Number.parseFloat(gridStyle.columnGap || "0") || 0;
      const measuredColumns = gridStyle.gridTemplateColumns
        .split(" ")
        .filter((column) => column.trim() && column !== "none").length;
      const estimatedColumns = Math.floor((gridWidth + gap) / (CATALOG_COURSE_CARD_MIN_WIDTH + gap));
      const columns = Math.max(1, measuredColumns || estimatedColumns);
      const rowsPerPage = window.matchMedia("(max-width: 860px)").matches
        ? CATALOG_MOBILE_ROWS_PER_PAGE
        : CATALOG_DESKTOP_ROWS_PER_PAGE;
      const leadingCatalogCards = shouldShowGenerationTile ? 1 : 0;
      const nextCoursesPerPage = Math.max(1, columns * rowsPerPage - leadingCatalogCards);
      setCoursesPerPage(nextCoursesPerPage);
    };

    updateCoursesPerPage();
    const observer = new ResizeObserver(updateCoursesPerPage);
    observer.observe(grid);
    window.addEventListener("resize", updateCoursesPerPage);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateCoursesPerPage);
    };
  }, [catalogControls.catalogViewLevel, shouldShowGenerationTile]);

  return (
    <div className="catalog-shell">
      <main className="home-page" id="main-content" tabIndex={-1}>
        <section className="catalog-page">
          <div className="catalog-directory-entry"><Link href="/Lycium/catalog/institutions">Find a course at your institution →</Link></div>
          <CatalogDiscoveryHeader
            studioMode={studioMode}
            viewLevel={catalogControls.catalogViewLevel}
            searchQuery={catalogControls.searchQuery}
            disabled={isSelectionMode}
            onViewLevelChange={catalogControls.handleCatalogViewLevelChange}
            onSearchChange={catalogControls.handleSearchQueryChange}
          />
          {studioMode && courseAuthoringAuth && <section className="course-hosted-drafts" aria-label="Hosted course drafts">
            <div><strong>Persistent course drafts</strong><span>{courseAuthoringAuth.session ? `Signed in as ${courseAuthoringAuth.session.email}` : "Sign in to sync authoring and generated courses across devices."}</span></div>
            {courseAuthoringAuth.session ? <button type="button" onClick={() => void courseAuthoringAuth.signOut()}>Sign out</button> : <form onSubmit={event => { event.preventDefault(); setAuthorAuthError(""); void courseAuthoringAuth.sendSignInLink(authorEmail).catch(error => setAuthorAuthError(error instanceof Error ? error.message : "Unable to request a sign-in link.")); }}>
              <label><span className="sr-only">Author email</span><input type="email" autoComplete="email" required value={authorEmail} onChange={event => setAuthorEmail(event.target.value)} placeholder="you@example.edu" /></label>
              <button type="submit" disabled={courseAuthoringAuth.busy}>{courseAuthoringAuth.busy ? "Sending…" : "Email sign-in link"}</button>
            </form>}
            {(courseAuthoringAuth.message || authorAuthError) && <p role="status">{authorAuthError || courseAuthoringAuth.message}</p>}
          </section>}
          <CatalogToolbar
            resultCount={catalogControls.visibleCourses.length}
            courseLayout={courseLayout}
            onCourseLayoutChange={setCourseLayout}
            catalogViewLevel={catalogControls.catalogViewLevel}
            sortMode={catalogControls.sortMode}
            pathSortMode={catalogControls.pathSortMode}
            activeFilterCount={catalogControls.activeFilterCount}
            showLockedCourses={catalogControls.showLockedCourses}
            collegeFilter={catalogControls.collegeFilter}
            collegeFilterOptions={catalogControls.collegeFilterOptions}
            departmentFilter={catalogControls.departmentFilter}
            departmentFilterOptions={catalogControls.departmentFilterOptions}
            difficultyFilter={catalogControls.difficultyFilter}
            difficultyFilterOptions={catalogControls.difficultyFilterOptions}
            activityFilter={catalogControls.activityFilter}
            onSortModeChange={catalogControls.handleSortModeChange}
            onPathSortModeChange={catalogControls.handlePathSortModeChange}
            showPrimaryAction={studioMode}
            primaryActionLabel={primaryActionLabel}
            primaryActionDisabled={primaryActionDisabled}
            onPrimaryAction={() => {
              if (isSelectionMode) {
                onCommitCatalogSelection();
                return;
              }
              if (catalogControls.catalogViewLevel === "courses") {
                createCourseModal.setIsOpen(true);
                return;
              }
              if (catalogControls.catalogViewLevel === "programs") {
                programEditor.openCreateProgramEditor();
                return;
              }
              programEditor.openCreateClusterEditor(catalogControls.selectedProgram);
            }}
            showContextAction={studioMode && showContextAction}
            contextActionLabel={contextActionLabel}
            onContextAction={() => {
              if (catalogControls.catalogViewLevel === "courses" && catalogControls.selectedProgram && catalogControls.selectedCluster) {
                programEditor.openEditClusterEditor(catalogControls.selectedProgram, catalogControls.selectedCluster);
                return;
              }
              if (catalogControls.selectedProgram) {
                programEditor.openEditProgramEditor(catalogControls.selectedProgram);
              }
            }}
            showCancelSelection={isSelectionMode}
            onCancelSelection={onCancelCatalogSelection}
            onShowLockedCoursesChange={catalogControls.handleShowLockedCoursesChange}
            onCollegeFilterChange={catalogControls.handleCollegeFilterChange}
            onDepartmentFilterChange={catalogControls.handleDepartmentFilterChange}
            onDifficultyFilterChange={catalogControls.handleDifficultyFilterChange}
            onActivityFilterChange={catalogControls.handleActivityFilterChange}
            onResetCatalogFilters={catalogControls.handleResetCatalogFilters}
          />
          <CatalogPathRow
            show={shouldShowCatalogPath}
            program={catalogControls.selectedProgram}
            cluster={catalogControls.selectedCluster}
            onNavigatePrograms={() => onCatalogDrilldown("programs")}
            onNavigateProgram={() => onCatalogDrilldown("clusters", catalogControls.selectedProgram)}
            onNavigateCluster={() =>
              onCatalogDrilldown("courses", catalogControls.selectedProgram, catalogControls.selectedCluster)
            }
          />

          {(catalogControls.catalogViewLevel === "programs" || catalogControls.catalogViewLevel === "clusters") && (
            <CatalogProgramShowcase
              viewLevel={catalogControls.catalogViewLevel}
              programs={catalogControls.visiblePrograms}
              clusters={catalogControls.visibleClusters}
              selectedProgram={catalogControls.selectedProgram}
              onProgramSelect={catalogControls.handleProgramSelect}
              onClusterSelect={catalogControls.handleClusterSelect}
              onToggleClusterSelection={onToggleProgramClusterSelection}
              selectionMode={catalogSelectionMode}
            />
          )}

          {catalogControls.catalogViewLevel === "courses" && (
            <>
              {catalogControls.selectedCluster && !isSelectionMode && (
                <CatalogRequirementRows
                  group={catalogControls.selectedCluster}
                  courseMap={catalogControls.catalogCourseMap}
                  progressCache={catalogControls.catalogProgressCache}
                  onOpenCourse={onOpenCourse}
                  onOpenSourceGaps={setSourceGapCourse}
                />
              )}
              <CatalogCourseGrid
                layout={courseLayout}
                courseGridRef={courseGridRef}
                generateStatus={generateStatus}
                generatingCourseTitle={generatingCourseTitle}
                generateMessage={generateMessage}
                generateProgress={generateProgress}
                visibleCourses={catalogControls.visibleCourses}
                catalogPageCourses={catalogPageCourses}
                publishingCourseKey={publishingCourseKey}
                onOpenCourse={onOpenCourse}
                onOpenInfo={setInfoCourse}
                onOpenSettings={() => onOpenSettings()}
                onRetryGenerate={onRetryGenerateCourse}
                onSearchPrerequisite={catalogControls.handlePrerequisiteSearch}
                selectionMode={catalogSelectionMode}
                onToggleCourseSelection={onToggleClusterCourseSelection}
              />
              {shouldShowCatalogPagination && (
                <CatalogPagination
                  activePage={activeCatalogPage}
                  firstVisibleResult={firstVisibleResult}
                  lastVisibleResult={lastVisibleResult}
                  totalPages={totalCatalogPages}
                  totalResults={catalogControls.visibleCourses.length}
                  onPageChange={catalogControls.setCatalogPage}
                />
              )}
            </>
          )}
        </section>
      </main>

      {createCourseModal.isOpen && (
        <CreateCourseModal
          prompt={prompt}
          level={level}
          sourceLinks={createCourseModal.sourceLinks}
          sourceFiles={createCourseModal.sourceFiles}
          canCreateCourse={canCreateCourse}
          aiLockedReason={aiLockedReason}
          generateStatus={generateStatus}
          generateMessage={generateMessage}
          levelOptions={CATALOG_LEVEL_OPTIONS}
          college={createCourseModal.college}
          department={createCourseModal.department}
          mode={createCourseModal.mode}
          collegeOptions={createCourseModal.collegeOptions}
          departmentOptions={createCourseModal.departmentOptions}
          onPromptChange={onPromptChange}
          onLevelChange={onLevelChange}
          onCollegeChange={createCourseModal.handleCollegeChange}
          onDepartmentChange={createCourseModal.setDepartment}
          onSourceLinkChange={createCourseModal.handleSourceLinkChange}
          onSourceFilesChange={createCourseModal.handleSourceFilesChange}
          onRemoveSourceFile={createCourseModal.handleRemoveSourceFile}
          onAddSourceLink={createCourseModal.addSourceLink}
          onModeChange={createCourseModal.setMode}
          onSubmit={createCourseModal.handleSubmit}
          onOpenSettings={(event) => {
            onOpenSettings(event);
            createCourseModal.setIsOpen(false);
          }}
          onClose={() => createCourseModal.setIsOpen(false)}
        />
      )}

      {infoCourse && (
        <CourseInfoModal
          course={infoCourse}
          isPublishing={publishingCourseKey === infoCourse.key}
          onPublishCourse={(course) => {
            onPublishCourse(course);
            setInfoCourse(null);
          }}
          onForkCourse={(course) => {
            onForkCourse(course);
            setInfoCourse(null);
          }}
          onDeleteCourseDraft={(course) => {
            onDeleteCourseDraft(course);
            setInfoCourse(null);
          }}
          onExportCourseDraft={onExportCourseDraft}
          onImportCourseDraft={async (file) => {
            await onImportCourseDraft(file);
            setInfoCourse(null);
          }}
          onResetCourseDraft={(course) => {
            onResetCourseDraft(course);
            setInfoCourse(null);
          }}
          onClose={() => setInfoCourse(null)}
        />
      )}

      {sourceGapCourse && (
        <CourseSourceGapModal
          course={sourceGapCourse}
          onQueueSource={async (course, gapId, url, description, files) => {
            if (course.snapshotId) {
              await onResumeCourseSourceGap(course, gapId, url, description, files);
              return;
            }
            onQueueCourseSourceGap(course, gapId, url, description);
          }}
          onClose={() => setSourceGapCourse(null)}
        />
      )}

      <ProgramStructureEditorModal
        isOpen={programEditor.editor.isOpen}
        kind={programEditor.editor.kind}
        mode={programEditor.editor.mode}
        title={programEditor.editor.title}
        description={programEditor.editor.description}
        canDelete={programEditor.editor.mode === "edit"}
        confirmDeleteOpen={programEditor.confirmDeleteOpen}
        onTitleChange={programEditor.setTitle}
        onDescriptionChange={programEditor.setDescription}
        onSave={programEditor.saveEditor}
        onOpenSelector={() => {
          const saved = programEditor.saveEditor();
          if (!saved?.program) {
            return;
          }
          programEditor.closeEditor();
          if (programEditor.editor.kind === "program") {
            onStartProgramSelection(saved.program.id);
            return;
          }
          if (saved.cluster) {
            onStartClusterSelection(saved.program.id, saved.cluster.id);
          }
        }}
        onOpenDeleteConfirm={() => programEditor.setConfirmDeleteOpen(true)}
        onCloseDeleteConfirm={() => programEditor.setConfirmDeleteOpen(false)}
        onConfirmDelete={programEditor.deleteEditorTarget}
        onClose={programEditor.closeEditor}
      />

      <CatalogFooter />
    </div>
  );
}
