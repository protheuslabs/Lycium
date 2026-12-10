import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, ClipboardCheck, Library, MousePointer2, Wrench } from "lucide-react";
import learningWorld from "../../assets/learning-world.webp";
import mobileLearningWorld from "../../assets/learning-world-mobile.webp";
import type { CourseEntry } from "../../courseTypes";
import { getCourseCategoryLabel } from "@lycium/contracts";
import { COURSE_CATALOG_PATH } from "../../utils/courseRouting";
import { selectDiscoveryCourses, type LearningLibrary } from "../../utils/learningLibrary";
import LearningCourseCard from "./LearningCourseCard";
import ContinueLearning from "./ContinueLearning";
import { CourseCardSkeleton } from "../Loading/Skeletons";
import { filterReleaseVisible, isReleaseVisible } from "../../releaseVisibility";

type LearnerHomeProps = { library: LearningLibrary; onOpenCourse: (course: CourseEntry) => void; isLoadingCourses?: boolean };

export default function LearnerHome({ library, onOpenCourse, isLoadingCourses = false }: LearnerHomeProps) {
  const [category, setCategory] = useState("all");
  const categories = Array.from(
    new Set(library.items.map(({ course }) => course.data.category).filter(Boolean)),
  );
  const featured = selectDiscoveryCourses(library.items, category);
  const ecosystemLinks = filterReleaseVisible([
    { id: "courses", href: COURSE_CATALOG_PATH, icon: BookOpen, title: "Courses", description: "Structured education" },
    { id: "tools", href: "/tools", icon: Wrench, title: "Studios", description: "Experiment and explore" },
    { id: "library", href: "/library", icon: Library, title: "Library", description: "Academic resources" },
    { id: "practice", href: "/practice", icon: ClipboardCheck, title: "Practice", description: "Develop mastery" },
  ], item => item.id);
  return (
    <main id="main-content" tabIndex={-1} className="learner-home">
      <section
        className="learner-home-hero"
        style={{ "--home-artwork": `url(${learningWorld.src})`, "--home-mobile-artwork": `url(${mobileLearningWorld.src})` } as CSSProperties}
        aria-labelledby="home-title"
      >
        <div className="learner-hero-content">
          <h1 id="home-title">Knowledge without barriers.</h1>
          <p className="learner-hero-kicker">A new way to learn</p>
          <p className="learner-hero-intro">Study. Experiment. Understand.<br />Structured education, interactive instruments, and a growing library of human knowledge.</p>
          <div className="learner-hero-actions">
            {isReleaseVisible("courses") && <Link href={COURSE_CATALOG_PATH} className="learner-primary-link">
              Explore courses
              <ArrowRight size={18} aria-hidden="true" />
            </Link>}
            {ecosystemLinks.some(item => item.id === "tools") && <Link href="/tools" className="learner-hero-secondary">
              Explore tools
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>}
          </div>
        </div>
      </section>
      <div className="learner-page-inner" aria-busy={isLoadingCourses}>
        <nav className="home-ecosystem-links" aria-label="Explore Lycium">
          {ecosystemLinks.map(({ id, href, icon: Icon, title, description }) => <Link href={href} key={id}><Icon size={18} aria-hidden="true"/><strong>{title}</strong><span>{description}</span></Link>)}
        </nav>
        {library.active.length > 0 && (
          <section className="home-continue" aria-labelledby="home-continue-title">
            <div>
              <h2 id="home-continue-title">Continue learning</h2>
            </div>
            <ContinueLearning item={library.active[0]} onOpenCourse={onOpenCourse} />
          </section>
        )}
        {(featured.length > 0 || isLoadingCourses) && <section className="home-course-section" aria-labelledby="home-courses-title">
          <header className="learner-section-heading">
            <div>
              <h2 id="home-courses-title" className="learner-display-heading">Find your next course</h2>
            </div>
            <div className="home-course-controls">
              <select
                aria-label="Filter home courses by subject"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="all">All subjects</option>
                {categories.map((id) => (
                  <option value={id} key={id}>
                    {getCourseCategoryLabel(id)}
                  </option>
                ))}
              </select>
              <Link href={COURSE_CATALOG_PATH}>
                View all courses
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </header>
          {isLoadingCourses ? <div className="learning-course-grid home-course-grid">{Array.from({length:2},(_,index)=><CourseCardSkeleton key={index}/>)}</div> :
            <div className={`learning-course-grid home-course-grid ${featured.length === 1 ? "home-course-grid--single" : ""}`}>
              {featured.map((item) => (
                <LearningCourseCard key={item.course.key} item={item} onOpenCourse={onOpenCourse} />
              ))}
            </div>}
        </section>}
        <section id="how-it-works" className="learning-model" aria-labelledby="learning-model-title">
          <h2 id="learning-model-title" className="learner-display-heading">Learn more than the answers.</h2>
          <div className="learning-model-steps">
            <article><BookOpen size={20} aria-hidden="true" /><h3>Learn</h3><p>Build understanding through structured lessons and readings.</p></article>
            <article><MousePointer2 size={20} aria-hidden="true" /><h3>Practice</h3><p>Apply ideas through practice activities and projects.</p></article>
            <article><ClipboardCheck size={20} aria-hidden="true" /><h3>Assess</h3><p>Check your understanding with quizzes and assessments.</p></article>
          </div>
        </section>
      </div>
    </main>
  );
}
