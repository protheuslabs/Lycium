import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  CalendarDays,
  Check,
  Library,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import libraryArtwork from "../../assets/library.jpg";
import type { CourseEntry } from "../../courseTypes";
import { getCourseCategoryLabel } from "@lycium/contracts";
import { COURSE_CATALOG_PATH, LIBRARY_PATH, TOOLS_PATH } from "../../utils/courseRouting";
import { selectDiscoveryCourses, type LearningLibrary } from "../../utils/learningLibrary";
import LearningCourseCard from "./LearningCourseCard";
import ContinueLearning from "./ContinueLearning";
import { CourseCardSkeleton } from "../Loading/Skeletons";
import { isApplicationVisible, isReleaseVisible } from "../../releaseVisibility";
import homeShowcaseAssets from "./homeShowcaseAssets.json";
import "./homeLanding.css";
import "./homeShowcase.css";

type LearnerHomeProps = { library: LearningLibrary; onOpenCourse: (course: CourseEntry) => void; isLoadingCourses?: boolean };

const toolUseCases = [
  {
    icon: CalendarDays,
    title: "Organize your entire day.",
    description: "Plan your schedule, manage tasks, build routines, and protect time for focused work.",
    examples: "Planner · Pomodoro · Time tracker",
    className: "home-tool-card--wide",
  },
  {
    icon: Atom,
    title: "Explore complex ideas.",
    description: "Work through graphing, chemistry, mathematics, and engineering with interactive tools.",
    examples: "Graphing · Chemistry · Mathematics",
    className: "home-tool-card--medium",
  },
  {
    icon: Sparkles,
    title: "Bring your ideas to life.",
    description: "Create and communicate with speech, presentations, transcription, and more.",
    examples: "Speech · Slides · Creative tools",
    className: "home-tool-card--narrow",
  },
];

const showcaseBasePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/u, "");

type ShowcaseCapture = (typeof homeShowcaseAssets.captures)[keyof typeof homeShowcaseAssets.captures];

function ApplicationPreview({ capture, className }: { capture: ShowcaseCapture; className: string }) {
  const sourceSet = `${showcaseBasePath}/${capture.small.file} ${capture.small.width}w, ${showcaseBasePath}/${capture.large.file} ${capture.large.width}w`;
  return (
    <figure className={`home-showcase-tile ${className}`}>
      <Link href={capture.route} className="home-showcase-image" aria-label={`Open ${capture.name}`}>
        <picture>
          <source type="image/webp" srcSet={sourceSet} sizes="(max-width: 560px) 100vw, (max-width: 900px) 48vw, 32vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${showcaseBasePath}/${capture.large.file}`} alt={capture.alt} width={capture.large.width} height={capture.large.height} loading={className.includes("orvane") ? "eager" : "lazy"} fetchPriority={className.includes("orvane") ? "high" : "auto"} decoding="async" />
        </picture>
      </Link>
      <figcaption><span><strong>{capture.name}</strong><small>{capture.category}</small></span><ArrowUpRight size={16} aria-hidden="true" /></figcaption>
    </figure>
  );
}

export default function LearnerHome({ library, onOpenCourse, isLoadingCourses = false }: LearnerHomeProps) {
  const [category, setCategory] = useState("all");
  const categories = Array.from(new Set(library.items.map(({ course }) => course.data.category).filter(Boolean)));
  const featured = selectDiscoveryCourses(library.items, category);
  const showTools = isReleaseVisible("tools");
  const showCourses = isReleaseVisible("courses");
  const showLibrary = isReleaseVisible("library");

  return (
    <main id="main-content" tabIndex={-1} className="learner-home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <h1 id="home-title">Knowledge<br />without barriers.</h1>
            <p className="home-hero-tagline">Everything you need to learn, work, and create.</p>
            <p className="home-hero-intro">Lycium brings thoughtful applications, structured courses, and open academic resources together in one accessible ecosystem.</p>
            <div className="home-hero-actions">
              {showTools && <Link href={TOOLS_PATH} className="home-primary-action">Explore Lycium <ArrowRight size={17} aria-hidden="true" /></Link>}
              {showCourses && <Link href={COURSE_CATALOG_PATH} className="home-secondary-action">Browse courses <ArrowUpRight size={17} aria-hidden="true" /></Link>}
            </div>
            <ul className="home-trust-points" aria-label="Lycium product features">
              <li><Check size={15} aria-hidden="true" /> Free tools</li>
              <li><Check size={15} aria-hidden="true" /> Browser-based</li>
              <li><Check size={15} aria-hidden="true" /> No installation</li>
            </ul>
          </div>
          {showTools && <section className="home-showcase-grid" aria-label="Explore Lycium applications">
            {isApplicationVisible("orvane", "recommendations") && <ApplicationPreview capture={homeShowcaseAssets.captures.orvane} className="home-showcase-tile--orvane" />}
            {isApplicationVisible("pomodoro-timer", "recommendations") && <ApplicationPreview capture={homeShowcaseAssets.captures.pomodoro} className="home-showcase-tile--pomodoro" />}
            {isApplicationVisible("molecule", "recommendations") && <ApplicationPreview capture={homeShowcaseAssets.captures.molecule} className="home-showcase-tile--molecule" />}
          </section>}
        </div>
      </section>

      <div className="learner-page-inner" aria-busy={isLoadingCourses}>
        {showCourses && library.active.length > 0 && (
          <section className="home-continue" aria-labelledby="home-continue-title">
            <p className="home-section-kicker">Pick up where you left off</p>
            <h2 id="home-continue-title">Continue learning</h2>
            <ContinueLearning item={library.active[0]} onOpenCourse={onOpenCourse} />
          </section>
        )}

        {showTools && (
          <section className="home-tools-section" aria-labelledby="home-tools-title">
            <header className="home-section-heading">
              <div><p className="home-section-kicker">Tools for real work</p><h2 id="home-tools-title">Powerful tools. Endless possibilities.</h2></div>
              <p>Useful software for curious minds, gathered in one place.</p>
            </header>
            <div className="home-tool-grid">
              {toolUseCases.map(({ icon: Icon, title, description, examples, className }) => (
                <article className={`home-tool-card ${className}`} key={title}>
                  <div className="home-tool-icon"><Icon size={21} aria-hidden="true" /></div>
                  <div><h3>{title}</h3><p>{description}</p></div>
                  <div className="home-tool-card-bottom"><span>{examples}</span><Link href={TOOLS_PATH} aria-label={`Browse tools: ${title}`}><ArrowUpRight size={18} aria-hidden="true" /></Link></div>
                </article>
              ))}
            </div>
          </section>
        )}

        {showCourses && (featured.length > 0 || isLoadingCourses) && (
          <section className="home-course-section" aria-labelledby="home-courses-title">
            <header className="learner-section-heading">
              <div><p className="home-section-kicker">Learn with depth</p><h2 id="home-courses-title" className="learner-display-heading">Build understanding that lasts.</h2></div>
              <div className="home-course-controls">
                <label className="visually-hidden" htmlFor="home-course-category">Filter courses by subject</label>
                <select id="home-course-category" value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="all">All subjects</option>
                  {categories.map((id) => <option value={id} key={id}>{getCourseCategoryLabel(id)}</option>)}
                </select>
                <Link href={COURSE_CATALOG_PATH}>View all courses <ArrowUpRight size={17} aria-hidden="true" /></Link>
              </div>
            </header>
            {isLoadingCourses ? <div className="learning-course-grid home-course-grid">{Array.from({ length: 2 }, (_, index) => <CourseCardSkeleton key={index} />)}</div> :
              <div className={`learning-course-grid home-course-grid ${featured.length === 1 ? "home-course-grid--single" : ""}`}>
                {featured.map((item) => <LearningCourseCard key={item.course.key} item={item} onOpenCourse={onOpenCourse} />)}
              </div>}
          </section>
        )}

        {showLibrary && (
          <section className="home-library-section" aria-labelledby="home-library-title">
            <div className="home-library-image"><Image src={libraryArtwork} alt="A welcoming reading space" fill sizes="(max-width: 700px) 100vw, 42vw" /></div>
            <div className="home-library-copy"><p className="home-section-kicker">A library without walls</p><h2 id="home-library-title">Knowledge should be within reach.</h2><p>Explore academic resources and open textbooks alongside practical tools and structured learning.</p><Link href={LIBRARY_PATH} className="home-inline-link">Explore the Library <ArrowRight size={17} aria-hidden="true" /></Link></div>
          </section>
        )}

        <section className="home-principles" aria-labelledby="home-principles-title">
          <header><p className="home-section-kicker">Built for people who want to understand</p><h2 id="home-principles-title">One place to learn, work, and create.</h2></header>
          <div className="home-principle-grid">
            <article><BookOpen size={20} aria-hidden="true" /><h3>Learn with structure</h3><p>Move beyond scattered links with courses built around connected ideas and practice.</p></article>
            <article><Wrench size={20} aria-hidden="true" /><h3>Use tools as you learn</h3><p>Turn concepts into experiments, calculations, plans, and creative work.</p></article>
            <article><ShieldCheck size={20} aria-hidden="true" /><h3>Keep knowledge accessible</h3><p>Find practical software and academic resources in one open ecosystem.</p></article>
          </div>
        </section>

        <section className="home-mission" aria-labelledby="home-mission-title">
          <div><p className="home-section-kicker">Why Lycium exists</p><h2 id="home-mission-title">Make the internet’s knowledge usable.</h2><p>Lycium organizes scattered information into tools and learning paths that help people build real skills and deeper understanding.</p></div>
          <div className="home-mission-mark" aria-hidden="true"><Library size={32} /><span>LYCIUM</span></div>
        </section>

        <section className="home-final-cta" aria-labelledby="home-final-title">
          <div><p className="home-section-kicker">Start anywhere</p><h2 id="home-final-title">Find something worth exploring.</h2></div>
          <div className="home-hero-actions">
            {showTools && <Link href={TOOLS_PATH} className="home-primary-action">Explore tools <ArrowRight size={17} aria-hidden="true" /></Link>}
            {showCourses && <Link href={COURSE_CATALOG_PATH} className="home-secondary-action">Browse courses <ArrowUpRight size={17} aria-hidden="true" /></Link>}
          </div>
        </section>
      </div>
    </main>
  );
}
