"use client";

import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import type { LyciumProgram,LyciumRequirementGroup } from "@lycium/contracts";
import { useAppRouteEffects } from "./useAppRouteEffects";
import { useSettingsRoute } from "./useSettingsRoute";
import { usePathname,useRouter } from "next/navigation";
import CourseCatalog from "./components/CourseCatalog/CourseCatalog";
import CourseLearningLayout from "./components/CourseLearningLayout/CourseLearningLayout";
import ProgramView from "./components/ProgramView/ProgramView";
import AppSettingsModal from "./components/SettingsModal/AppSettingsModal";
import TopBar from "./components/TopBar/TopBar";
import LearnerPages from "./components/LearnerPages/LearnerPages";
import ActivityLandingPage from "./components/LearnerPages/ActivityLandingPage";
import CourseOverview from "./components/LearnerPages/CourseOverview";
import CourseLoadState from "./components/LearnerPages/CourseLoadState";
import ToolsPage from "./components/Tools/ToolsPage";
import LibraryWorkspace from "./components/Library/LibraryWorkspace";
import LibraryDiscoverHome from "./components/Library/LibraryDiscoverHome";
import AcademicDirectory from "./components/AcademicDirectory/AcademicDirectory";
import { localCourses } from "./courseData/localCourses";
import { localPrograms,programBenchmarks } from "./courseData/programs";
import sourceRecordsData from "./courseData/sourceRecords";
import type { CourseEntry } from "./courseTypes";
import { hostedSupabaseCourseRepository } from "./courseData/supabaseCourseRepository";
import { useSupabaseCourseAuth } from "./hooks/useSupabaseCourseAuth";
import { useCourseEnrollments } from "./hooks/useCourseEnrollments";
import { useAgentSettings } from "./hooks/useAgentSettings";
import { describeAiConnectionReadiness } from "./utils/aiConnectionReadiness";
import { useConfiguredCourses } from "./hooks/useConfiguredCourses";
import { useCourseEditingActions } from "./hooks/useCourseEditingActions";
import { useCourseGenerationActions } from "./hooks/useCourseGenerationActions";
import { useCourseProgressState } from "./hooks/useCourseProgressState";
import { useCourseSectionRegenerationActions } from "./hooks/useCourseSectionRegenerationActions";
import { useCourseSourceGapActions } from "./hooks/useCourseSourceGapActions";
import { useProgramArtifacts } from "./hooks/useProgramArtifacts";
import { API_BASE,scrollCoursePageToTop } from "./runtime/appRuntime";
import { summarizeCourseProgress } from "./utils/courseProgress";
import { COURSE_CATALOG_PATH,COURSE_CATALOG_COURSES_PATH,COURSE_CATALOG_PROGRAMS_PATH,browserPathForRoute,getCatalogClusterPath,getCatalogProgramPath,getCoursePath,getCoursePathSlug,getProgramClusterPathSlug,getProgramPathSlug,getSectionPathSlug,parseCourseRoute } from "./utils/courseRouting";
import { mergeCourseEntriesByKey,readPersistedLocalCourseEntries } from "./utils/localCourseDrafts";
import { readSettingsBackdropPath } from "./utils/settingsRouteState";
import { useCourseRouteNavigation } from "./hooks/useCourseRouteNavigation";
import { useCatalogSelectionBuilder } from "./hooks/useCatalogSelectionBuilder";
import { useProgramCatalogEditor } from "./hooks/useProgramCatalogEditor";
import { useClientMounted } from "./hooks/useClientMounted";

type AppProps = {
  initialPath?: string;
};
function App({ initialPath }: AppProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const resolvedInitialPath = initialPath ?? pathname ?? COURSE_CATALOG_PATH;
  const settingsReturnPathRef = useRef(COURSE_CATALOG_PATH);
  const [courses, setCourses] = useState<CourseEntry[]>(localCourses);
  const [programs, setPrograms] = useState<LyciumProgram[]>(localPrograms);
  const [currentCourseKey, setCurrentCourseKey] = useState(localCourses[0]?.key ?? "");
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [level, setLevel] = useState("");
  const [learnerId, setLearnerId] = useState<number | null>(null);
  const [routeSearch, setRouteSearch] = useState("");
  const [hostedCourseLoadError, setHostedCourseLoadError] = useState(false);
  const [hostedCourseLoading, setHostedCourseLoading] = useState(false);
  const courseAuthoringAuth = useSupabaseCourseAuth();
  const courseEnrollment = useCourseEnrollments(courseAuthoringAuth.session);
  const currentPath = `${pathname ?? resolvedInitialPath}${routeSearch}`;
  const [courseKeyToOpenInEditMode, setCourseKeyToOpenInEditMode] = useState<string | null>(null);
  const [pageBehindSettingsPath, setPageBehindSettingsPath] = useState(() => {
    return parseCourseRoute(resolvedInitialPath).kind === "settings" ? readSettingsBackdropPath() : resolvedInitialPath;
  });
  const currentPathRef = useRef(currentPath);

  useEffect(() => {
    const syncSearch = () => setRouteSearch(window.location.search);
    syncSearch();
    window.addEventListener("popstate", syncSearch);
    window.addEventListener("lycium:locationchange", syncSearch);
    return () => {
      window.removeEventListener("popstate", syncSearch);
      window.removeEventListener("lycium:locationchange", syncSearch);
    };
  }, []);

  const route = useMemo(() => parseCourseRoute(currentPath), [currentPath]);
  const viewRoute = useMemo(
    () => (route.kind === "settings" ? parseCourseRoute(pageBehindSettingsPath) : route),
    [pageBehindSettingsPath, route],
  );
  const agentSettings = useAgentSettings(route.kind, API_BASE);
  const { programArtifacts, submitProgramArtifact } = useProgramArtifacts();
  const clientMounted = useClientMounted();
  const routeCourses = useMemo(
    () => clientMounted ? mergeCourseEntriesByKey(readPersistedLocalCourseEntries(), courses) : courses,
    [clientMounted, courses],
  );

  const coursesByPathSlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const course of routeCourses) {
      map.set(getCoursePathSlug(course), course.key);
    }
    return map;
  }, [routeCourses]);

  const programsByPathSlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const program of programs) {
      map.set(getProgramPathSlug(program), program.id);
    }
    return map;
  }, [programs]);

  const resolveCourseKeyFromPath = useCallback((courseSlug: string | null, hostedCourseId?: string | null): string | null => {
    if (courseSlug === "hosted" && hostedCourseId) return `hosted:${hostedCourseId}`;
    return courseSlug ? coursesByPathSlug.get(courseSlug) ?? null : null;
  }, [coursesByPathSlug]);

  const selectedCourseFromPath = useMemo(() => {
    if (viewRoute.kind !== "course") {
      return null;
    }
    const key = resolveCourseKeyFromPath(viewRoute.courseSlug, viewRoute.hostedCourseId);
    return key ? routeCourses.find((course) => course.key === key) ?? null : null;
  }, [resolveCourseKeyFromPath, routeCourses, viewRoute.courseSlug, viewRoute.hostedCourseId, viewRoute.kind]);

  const selectedCourse = useMemo(() => {
    if (viewRoute.kind === "course") {
      return selectedCourseFromPath ?? undefined;
    }

    const match = selectedCourseFromPath ?? courses.find((course) => course.key === currentCourseKey);
    return match ?? courses[0];
  }, [courses, currentCourseKey, selectedCourseFromPath, viewRoute.kind]);

  useEffect(() => {
    if (viewRoute.kind !== "course" || viewRoute.courseSlug !== "hosted") return;
    const id = viewRoute.hostedCourseId;
    if (!id || !hostedSupabaseCourseRepository) {
      setHostedCourseLoading(false);
      setHostedCourseLoadError(true);
      return;
    }
    if (routeCourses.some(course => course.key === `hosted:${id}`)) {
      setHostedCourseLoading(false);
      setHostedCourseLoadError(false);
      return;
    }
    let active = true;
    setHostedCourseLoading(true);
    setHostedCourseLoadError(false);
    hostedSupabaseCourseRepository.getPublishedCourse(id).then(entry => {
      if (!active) return;
      if (!entry) {
        setHostedCourseLoadError(true);
        return;
      }
      setCourses(current => mergeCourseEntriesByKey(current, [{ ...entry, source: "remote" }]));
    }).catch(error => {
      console.warn("Published course could not be retrieved:", error);
      if (active) setHostedCourseLoadError(true);
    }).finally(() => {
      if (active) setHostedCourseLoading(false);
    });
    return () => { active = false; };
  }, [routeCourses, viewRoute.courseSlug, viewRoute.hostedCourseId, viewRoute.kind]);

  const selectedProgram = useMemo(() => {
    if (viewRoute.kind !== "program" || !viewRoute.programSlug) {
      return null;
    }
    const programId = programsByPathSlug.get(viewRoute.programSlug);
    return programId ? programs.find((program) => program.id === programId) ?? null : null;
  }, [programs, programsByPathSlug, viewRoute.kind, viewRoute.programSlug]);

  const selectedCatalogProgram = useMemo(() => {
    if (viewRoute.kind !== "home" || !viewRoute.programSlug) {
      return null;
    }
    const programId = programsByPathSlug.get(viewRoute.programSlug);
    return programId ? programs.find((program) => program.id === programId) ?? null : null;
  }, [programs, programsByPathSlug, viewRoute.kind, viewRoute.programSlug]);

  const selectedCatalogCluster = useMemo(() => {
    if (!selectedCatalogProgram || !viewRoute.clusterSlug) {
      return null;
    }
    return (
      selectedCatalogProgram.requirementGroups.find(
        (cluster) => getProgramClusterPathSlug(cluster) === viewRoute.clusterSlug,
      ) ?? null
    );
  }, [selectedCatalogProgram, viewRoute.clusterSlug]);

  const sections = useMemo(
    () =>
      (selectedCourse?.data?.modules ?? []).flatMap((module, moduleIndex) =>
        module.sections.map((section, sectionIndex) => ({
          ...section,
          moduleId: module.id,
          moduleIndex,
          moduleTitle: module.title,
          displayNumber: `${moduleIndex + 1}.${sectionIndex + 1}`,
        })),
      ),
    [selectedCourse],
  );

  const routeSectionIndex = useMemo(() => {
    if (viewRoute.kind !== "course" || !viewRoute.unitSlug) {
      return -1;
    }

    return sections.findIndex((section) => getSectionPathSlug(section) === viewRoute.unitSlug);
  }, [sections, viewRoute.kind, viewRoute.unitSlug]);
  const visibleSectionIndex = routeSectionIndex >= 0 ? routeSectionIndex : currentSectionIndex;
  const currentSection = sections[visibleSectionIndex] ?? null;
  const orderMandatory = selectedCourse?.data?.orderMandatory ?? false;
  const {
    progress,
    resolvedSectionStatuses,
    completedSectionIds,
    handleSectionTimedStatusChange,
    handleCompleteSection,
  } = useCourseProgressState({
    selectedCourse: viewRoute.kind === "course" && viewRoute.unitSlug ? selectedCourse : null,
    sections,
    orderMandatory,
    session: courseAuthoringAuth.session,
    currentSectionId: viewRoute.kind === "course" && viewRoute.unitSlug ? currentSection?.id ?? null : null,
  });

  const courseProgress = summarizeCourseProgress(sections, {
    completedSectionIds: progress.completedSectionIds,
    sectionStatuses: resolvedSectionStatuses,
  });

  const routeToHome = useCallback(() => {
    if (currentPath !== COURSE_CATALOG_PATH) {
      router.push(COURSE_CATALOG_PATH);
    }
    currentPathRef.current = COURSE_CATALOG_PATH;
  }, [currentPath, router]);

  const routeToCatalogDrilldown = useCallback(
    (
      viewLevel: "programs" | "courses" | "clusters",
      program: LyciumProgram | null = null,
      cluster: LyciumRequirementGroup | null = null,
    ) => {
      const nextPath = cluster && program
        ? getCatalogClusterPath(program, cluster)
        : program
          ? getCatalogProgramPath(program)
          : viewLevel === "programs"
            ? COURSE_CATALOG_PROGRAMS_PATH
            : COURSE_CATALOG_COURSES_PATH;
      if (currentPathRef.current !== nextPath) {
        if (typeof window === "undefined") {
          router.push(nextPath);
        } else {
          window.history.pushState(null, "", browserPathForRoute(nextPath));
        }
      }
      currentPathRef.current = nextPath;
      scrollCoursePageToTop();
    },
    [router],
  );
  const navigateCatalogPath = useCallback(
    (path: string) => {
      if (currentPathRef.current !== path) {
        if (typeof window === "undefined") {
          router.push(path);
        } else {
          window.history.pushState(null, "", browserPathForRoute(path));
        }
      }
      currentPathRef.current = path;
      scrollCoursePageToTop();
    },
    [router],
  );
  const {
    cancelCatalogSelection,
    catalogSelectionMode,
    commitCatalogSelection,
    setCatalogSelectionMode,
    startClusterSelection,
    startProgramSelection,
    toggleClusterSelection,
    toggleCourseSelection,
  } = useCatalogSelectionBuilder({
    courses,
    programs,
    setPrograms,
  });
  const programEditor = useProgramCatalogEditor({
    programs,
    setPrograms,
    onCatalogNavigate: navigateCatalogPath,
  });

  const { queueCourseSourceGap } = useCourseSourceGapActions({ setCourses });

  const { routeToSettings, closeSettingsModal } = useSettingsRoute({
    currentPath, currentPathRef, pageBehindSettingsPath, setPageBehindSettingsPath, settingsReturnPathRef, router,
  });

  useEffect(() => {
    const openAiConnections = () => routeToSettings();
    window.addEventListener("lycium:open-ai-connections", openAiConnections);
    return () => window.removeEventListener("lycium:open-ai-connections", openAiConnections);
  }, [routeToSettings]);

  const { openCourseByEntry, pushSectionPath, rememberCourseSection } = useCourseRouteNavigation({
    router,
    currentPathRef,
    setCurrentCourseKey,
    setCurrentSectionIndex,
    session: courseAuthoringAuth.session,
  });

  const handleManualCourseCreated = useCallback((course: CourseEntry) => {
    setCourseKeyToOpenInEditMode(course.key);
  }, []);
  const handleInitialEditModeConsumed = useCallback(() => {
    setCourseKeyToOpenInEditMode(null);
  }, []);
  const { createManualCourse, deleteCourseDraft, exportCourseDraft, forkCourse, importCourseDraft, resetCourseDraft, saveCourseDraft } = useCourseEditingActions({
    courses,
    courseSession: courseAuthoringAuth.session,
    openCourseByEntry,
    setCourses,
    onManualCourseCreated: handleManualCourseCreated,
  });
  const goToSectionIndex = useCallback((index: number) => {
    setCurrentSectionIndex(index);
    const section = sections[index];
    if (selectedCourse && section) {
      pushSectionPath(selectedCourse, section);
    }
  }, [pushSectionPath, sections, selectedCourse]);

  const activeAiConnection = useMemo(
    () => describeAiConnectionReadiness(agentSettings.agentKeys),
    [agentSettings.agentKeys],
  );
  const activeAiReady = activeAiConnection.ready;

  const { regenerateCourseSection } = useCourseSectionRegenerationActions({
    learnerId,
    activeAiReady,
    aiLockedReason: activeAiConnection.lockedReason,
    openCourseByEntry,
    setCourses,
  });

  const {
    generateStatus,
    generateMessage,
    generateProgress,
    generateTitle,
    publishingCourseKey,
    handleGenerateCourse,
    handleRetryGenerateCourse,
    handlePublishCourse,
    handleResumeCourseSourceGap,
  } = useCourseGenerationActions({
    prompt,
    level,
    learnerId,
    activeAiReady,
    aiLockedReason: activeAiConnection.lockedReason,
    setCourses,
    setPrompt,
    openCourseByEntry,
  });

  const courseLoad = useConfiguredCourses({ setCourses, setLearnerId, setPrograms });

  useAppRouteEffects({
    session: courseAuthoringAuth.session, setCourses, routeCourses, currentPath, currentPathRef,
    settingsReturnPathRef, route, viewRoute, programsLoading: courseLoad.programsLoading,
    clientMounted, programsByPathSlug, router, setCatalogSelectionMode,
    resolveCourseKeyFromPath, pushSectionPath, rememberCourseSection,
  });

  return (
    <div className="app-root" inert={!clientMounted}>
      {!(viewRoute.kind === "course" && viewRoute.unitSlug) && <TopBar onOpenSettings={routeToSettings} onOpenCatalog={routeToHome} currentPage={viewRoute.kind} auth={courseAuthoringAuth} />}

      {viewRoute.kind === "tools" ? (
        <ToolsPage />
      ) : viewRoute.kind === "library" ? (
        currentPath.split("?", 1)[0].replace(/\/$/, "").endsWith("/library") && !/[?&](?:view=catalog(?:&|$)|book=)/.test(currentPath) ? (
          <LibraryDiscoverHome />
        ) : (
          <LibraryWorkspace />
        )
      ) : viewRoute.kind === "directory" ? (
        <AcademicDirectory />
      ) : viewRoute.kind === "practice" || viewRoute.kind === "assessments" ? (
        <ActivityLandingPage kind={viewRoute.kind} />
      ) : viewRoute.kind === "course" && viewRoute.courseSlug === "hosted" && !selectedCourse ? (
        <CourseLoadState error={!hostedCourseLoading && hostedCourseLoadError} />
      ) : (routeCourses.length === 0 && courseLoad.error && viewRoute.kind !== "landing" && viewRoute.kind !== "learning") || (viewRoute.kind === "program" && courseLoad.programsLoading) ? (
        <CourseLoadState error={courseLoad.error} />
      ) : viewRoute.kind === "landing" || viewRoute.kind === "learning" ? (
        <LearnerPages page={viewRoute.kind} courses={routeCourses} onOpenCourse={openCourseByEntry} onOpenSection={pushSectionPath} auth={courseAuthoringAuth} enrollment={courseEnrollment} isLoadingCourses={courseLoad.loading && routeCourses.length === 0} />
      ) : viewRoute.kind === "home" || viewRoute.kind === "studio" ? (
        <CourseCatalog
          studioMode={viewRoute.kind === "studio"}
          isLoadingCourses={courseLoad.loading && courses.length === 0}
          courses={routeCourses}
          programs={programs}
          catalogView={viewRoute.kind === "home" ? viewRoute.catalogView ?? null : null}
          catalogProgramId={selectedCatalogProgram?.id ?? null}
          catalogClusterId={selectedCatalogCluster?.id ?? null}
          prompt={prompt}
          level={level}
          canCreateCourse={activeAiReady}
          aiLockedReason={activeAiConnection.lockedReason}
          generateStatus={generateStatus}
          generateMessage={generateMessage}
          generateProgress={generateProgress}
          generateTitle={generateTitle}
          onPromptChange={setPrompt}
          onLevelChange={setLevel}
          onGenerateCourse={handleGenerateCourse}
          onRetryGenerateCourse={handleRetryGenerateCourse}
          onOpenCourse={(course) => {
            if (course.status === "draft") void openCourseByEntry(course);
            else if (course.key.startsWith("hosted:")) window.location.assign(browserPathForRoute(getCoursePath(course)));
            else router.push(getCoursePath(course));
          }}
          onQueueCourseSourceGap={queueCourseSourceGap}
          onResumeCourseSourceGap={handleResumeCourseSourceGap}
          catalogSelectionMode={catalogSelectionMode}
          programEditor={programEditor}
          onStartProgramSelection={startProgramSelection}
          onStartClusterSelection={startClusterSelection}
          onToggleProgramClusterSelection={toggleClusterSelection}
          onToggleClusterCourseSelection={toggleCourseSelection}
          onCommitCatalogSelection={commitCatalogSelection}
          onCancelCatalogSelection={cancelCatalogSelection}
          onCatalogDrilldown={routeToCatalogDrilldown} onPublishCourse={handlePublishCourse}
          onForkCourse={forkCourse} onCreateManualCourse={createManualCourse}
          onDeleteCourseDraft={deleteCourseDraft} onExportCourseDraft={exportCourseDraft}
          onImportCourseDraft={importCourseDraft} onResetCourseDraft={resetCourseDraft}
          publishingCourseKey={publishingCourseKey}
          onOpenSettings={routeToSettings}
          courseAuthoringAuth={courseAuthoringAuth}
        />
      ) : viewRoute.kind === "program" && selectedProgram ? (
        <ProgramView
          program={selectedProgram}
          courses={courses}
          benchmarks={programBenchmarks[selectedProgram.id as keyof typeof programBenchmarks] ?? []}
          portfolioArtifacts={new Map()} submittedArtifacts={programArtifacts} sources={sourceRecordsData.sources}
          onOpenCourse={openCourseByEntry} onOpenCatalog={routeToHome} onSubmitArtifact={submitProgramArtifact}
        />
      ) : viewRoute.kind === "course" && !viewRoute.unitSlug && selectedCourse ? (
        <CourseOverview course={selectedCourse} sources={sourceRecordsData.sources} onOpenCourse={openCourseByEntry} onOpenSection={pushSectionPath} auth={courseAuthoringAuth} enrollment={courseEnrollment} />
      ) : (
        <CourseLearningLayout
          key={selectedCourse?.key ?? "no-course"}
          sections={sections}
          visibleSectionIndex={visibleSectionIndex}
          selectedCourse={selectedCourse}
          authSession={courseAuthoringAuth.session}
          currentSection={currentSection}
          courseProgress={courseProgress}
          resolvedSectionStatuses={resolvedSectionStatuses}
          completedSectionIds={completedSectionIds}
          orderMandatory={orderMandatory}
          sources={sourceRecordsData.sources}
          onSectionSelect={goToSectionIndex}
	          onCompleteSection={handleCompleteSection}
	          onSectionTimedStatusChange={handleSectionTimedStatusChange}
          onSaveCourseDraft={saveCourseDraft}
          initialEditCourseKey={courseKeyToOpenInEditMode}
          onInitialEditModeConsumed={handleInitialEditModeConsumed}
            canUseAiRefresh={activeAiReady}
            aiConnectionLockReason={activeAiConnection.lockedReason}
            onRegenerateSection={regenerateCourseSection}
	        />
      )}

      <AppSettingsModal isOpen={route.kind === "settings"} agentSettings={agentSettings} onClose={closeSettingsModal} />
    </div>
  );
}

export default App;
