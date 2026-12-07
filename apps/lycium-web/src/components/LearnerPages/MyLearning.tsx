import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Wrench, ClipboardCheck } from "lucide-react";
import type { CourseEntry, CourseSection } from "../../courseTypes";
import { selectLearningCourses, type LearningLibrary, type LearningSort, type LearningView } from "../../utils/learningLibrary";
import { ASSESSMENTS_PATH, COURSE_CATALOG_PATH, TOOLS_PATH } from "../../utils/courseRouting";
import LearningCourseCard from "./LearningCourseCard";
import ContinueLearning from "./ContinueLearning";
import MyLearningControls from "./MyLearningControls";
import PracticeList from "./PracticeList";
import { CourseCardSkeleton, ContinueLearningSkeleton } from "../Loading/Skeletons";
import { UTILITY_REGISTRY, getUtility } from "../Utilities/utilityRegistry";
import { readQuickToolsPreferences } from "../Utilities/quickToolsPreferences";

type MyLearningProps = {
  library: LearningLibrary;
  onOpenCourse: (course: CourseEntry) => void;
  onOpenSection: (course: CourseEntry, section: CourseSection) => void;
  isAuthenticated: boolean;
  isRestoringAuth: boolean;
  isLoadingEnrollments: boolean;
  enrollmentError: string;
  onRequestSignIn: () => void;
  isLoadingCourses?: boolean;
};

export default function MyLearning({ library, onOpenCourse, onOpenSection, isAuthenticated, isRestoringAuth, isLoadingEnrollments, enrollmentError, onRequestSignIn, isLoadingCourses = false }: MyLearningProps) {
  const [view, setView] = useState<LearningView>("active");
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [sort, setSort] = useState<LearningSort>("title");
  const [recentTools, setRecentTools] = useState<string[]>([]);
  useEffect(() => {
    const refresh = () => setRecentTools(readQuickToolsPreferences(UTILITY_REGISTRY.map(item => item.id)).recentIds.slice(0, 4));
    refresh();
    window.addEventListener("lycium:quicktoolschange", refresh);
    return () => window.removeEventListener("lycium:quicktoolschange", refresh);
  }, []);
  const subjects = useMemo(() => Array.from(new Set(library.items.map((item) => item.department))).sort(), [library.items]);
  const items = useMemo(() => selectLearningCourses(library, view, query, subject, sort), [library, view, query, subject, sort]);
  const isFiltered = Boolean(query.trim()) || subject !== "all";
  const hasLearning = library.active.length + library.completed.length > 0;
  return (
    <main id="main-content" tabIndex={-1} className="my-learning learner-page-inner" aria-busy={isLoadingCourses || isLoadingEnrollments}>
      <header className="my-learning-heading">
        <div><h1>Dashboard</h1><p>Your learning and tools in one place.</p></div>
        <Link href={COURSE_CATALOG_PATH} className="learner-text-link">Explore courses<ArrowRight size={17} aria-hidden="true" /></Link>
      </header>
      <nav className="dashboard-shortcuts" aria-label="Dashboard sections">
        <a href="#my-courses-heading"><BookOpen size={19} aria-hidden="true"/>My Learning</a>
        <Link href={TOOLS_PATH}><Wrench size={19} aria-hidden="true"/>My Tools</Link>
        <Link href={ASSESSMENTS_PATH}><ClipboardCheck size={19} aria-hidden="true"/>My Work</Link>
      </nav>
      {recentTools.length > 0 && <section className="dashboard-recent-tools" aria-labelledby="recent-tools-heading"><h2 id="recent-tools-heading">Recently used tools</h2><div>{recentTools.flatMap(id => { const item = getUtility(id); return item ? [<Link key={item.id} href={item.route}><item.icon size={20} aria-hidden="true"/>{item.name}</Link>] : []; })}</div></section>}
      {!isAuthenticated && !isRestoringAuth && <aside className="my-learning-account-notice">
        <span>Sign in to save course enrollments to your account. Public courses remain available without an account.</span>
        <button type="button" className="learner-text-link" onClick={onRequestSignIn}>Sign in</button>
      </aside>}
      {isLoadingEnrollments && <p className="my-learning-status" role="status">Loading your enrolled courses…</p>}
      {enrollmentError && <p className="my-learning-status my-learning-status--error" role="alert">{enrollmentError}</p>}
      {isLoadingCourses ? <section className="dashboard-continue"><h2>Continue learning</h2><ContinueLearningSkeleton/></section> : library.active[0] && (
        <section className="dashboard-continue" aria-labelledby="continue-heading">
          <h2 id="continue-heading">Continue learning</h2>
          <ContinueLearning item={library.active[0]} onOpenCourse={onOpenCourse} />
        </section>
      )}
      {isAuthenticated && <PracticeList items={library.active} onOpenSection={onOpenSection} />}
      <section className="my-learning-courses" aria-labelledby="my-courses-heading">
        <header className="learner-section-heading"><h2 id="my-courses-heading">Your courses</h2></header>
        <MyLearningControls view={view} query={query} subject={subject} sort={sort} subjects={subjects} counts={{ active: library.active.length, completed: library.completed.length, all: library.active.length + library.completed.length }} onViewChange={setView} onQueryChange={setQuery} onSubjectChange={setSubject} onSortChange={setSort} />
        <section id="learning-course-panel" role="tabpanel" aria-labelledby={`learning-tab-${view}`}>
          {isLoadingCourses || isLoadingEnrollments ? <div className="learning-course-grid my-learning-list">{Array.from({length:3},(_,index)=><CourseCardSkeleton key={index}/>)}</div> : items.length > 0 ? <div className="learning-course-grid my-learning-list">{items.map((item) => <LearningCourseCard key={item.course.key} item={item} showProgress returnTo="learning" onOpenCourse={onOpenCourse} />)}</div> : <div className="learner-empty">
            <BookOpen size={32} aria-hidden="true" />
            <h3>{isFiltered ? "No matching courses" : !hasLearning ? "Find your first course" : view === "completed" ? "No completed courses yet" : view === "active" ? "You're all caught up" : "Your learning library"}</h3>
            <p>{isFiltered ? "Try a different title, topic, or subject." : !hasLearning ? isAuthenticated ? "Enroll in a published course to add it here." : "You haven't started a course yet." : view === "completed" ? "Completed courses will appear here." : view === "active" ? "There are no courses in progress." : "Start a course to save your progress here."}</p>
            {isFiltered ? <button type="button" className="learner-text-link" onClick={() => { setQuery(""); setSubject("all"); }}>Clear filters</button> : <Link className="learner-primary-link" href={COURSE_CATALOG_PATH}>Explore courses<ArrowRight size={18} aria-hidden="true" /></Link>}
          </div>}
        </section>
        <p className="learner-storage-label">{isAuthenticated ? "Course enrollments are saved to your account. Learning progress remains on this device." : "Progress saved on this device"}</p>
      </section>
    </main>
  );
}
