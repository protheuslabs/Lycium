"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";
import Link from "next/link";
import { repositorySet } from "../../runtime/appRuntime";
import { COURSE_CATALOG_PATH, getCoursePath, LIBRARY_PATH } from "../../utils/courseRouting";
import { TOOL_REGISTRY } from "../Tools/toolRegistry";
import { filterApplications, isReleaseVisible } from "../../releaseVisibility";
import { libraryRepository } from "../Library/libraryRepository";
import type { LibrarySearchHit } from "@lycium/data-access";
import type { CourseCardRecord } from "@lycium/data-access";

type ResultTab = "all" | "courses" | "tools" | "library";
const tabs: Array<{ id: ResultTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "courses", label: "Courses" },
  { id: "tools", label: "Tools" },
  { id: "library", label: "Library" },
];

function libraryResultHref(hit: LibrarySearchHit, query: string) {
  const params = new URLSearchParams({ q: query, book: hit.publication.id, edition: hit.edition.id, section: hit.node.id });
  return `${LIBRARY_PATH}?${params.toString()}`;
}

export default function SiteSearch() {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<ResultTab>("all");
  const [courses, setCourses] = useState<CourseCardRecord[]>([]);
  const [libraryHits, setLibraryHits] = useState<LibrarySearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalizedQuery = query.trim().toLocaleLowerCase();

  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);

  useEffect(() => {
    if (!expanded || !normalizedQuery) {
      setCourses([]);
      setLibraryHits([]);
      setLoading(false);
      setError("");
      return;
    }
    let live = true;
    setLoading(true);
    setError("");
    setCourses([]);
    setLibraryHits([]);
    const timer = window.setTimeout(() => {
      void Promise.allSettled([
        isReleaseVisible("courses") ? repositorySet.courses.listCourses() : Promise.resolve([]),
        isReleaseVisible("library") ? libraryRepository.searchLibrary(query.trim(), {}, 12) : Promise.resolve([]),
      ]).then(([courseResult, libraryResult]) => {
        if (!live) return;
        if (courseResult.status === "fulfilled") {
          const term = normalizedQuery;
          setCourses(courseResult.value.filter(item => `${item.title} ${item.shortDescription ?? ""} ${item.category ?? ""} ${(item.tags ?? []).join(" ")}`.toLocaleLowerCase().includes(term)).slice(0, 8));
        } else {
          setCourses([]);
        }
        if (libraryResult.status === "fulfilled") setLibraryHits(libraryResult.value);
        else setLibraryHits([]);
        if (courseResult.status === "rejected" && libraryResult.status === "rejected") setError("Search is temporarily unavailable.");
        setLoading(false);
      });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [expanded, normalizedQuery, query]);

  const tools = useMemo(() => {
    if (!normalizedQuery || !isReleaseVisible("tools")) return [];
    return filterApplications(TOOL_REGISTRY, item => item.id, "search").filter(item =>
      `${item.name} ${item.description} ${item.subject}`.toLocaleLowerCase().includes(normalizedQuery),
    ).slice(0, 8);
  }, [normalizedQuery]);
  const results = { courses, tools, library: libraryHits };
  const countFor = (tab: ResultTab) => tab === "all"
    ? courses.length + tools.length + libraryHits.length
    : results[tab].length;

  const close = () => {
    setExpanded(false);
    setQuery("");
    setActiveTab("all");
  };

  return (
    <div className={`site-search-control${expanded ? " is-expanded" : ""}`}>
      {!expanded ? (
        <button className="site-search-trigger" type="button" aria-label="Open search" title="Search courses, tools, and library" onClick={() => setExpanded(true)}>
          <Search size={21} aria-hidden="true" />
        </button>
      ) : (
        <div className="site-search-expanded" role="search">
          <Search size={19} aria-hidden="true" />
          <input ref={inputRef} type="search" aria-label="Search courses, tools, and library" placeholder="Search courses, tools, and library…" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Escape") close(); }} />
          <button type="button" className="site-search-close" aria-label="Close search" onClick={close}><X size={17} aria-hidden="true" /></button>
        </div>
      )}
      {expanded && normalizedQuery && (
        <section className="site-search-results" aria-label="Search results" aria-live="polite">
          <div className="site-search-tabs" role="tablist" aria-label="Search result categories">
            {tabs.filter(tab => tab.id === "all" || isReleaseVisible(tab.id)).map(tab => <button key={tab.id} id={`site-search-tab-${tab.id}`} type="button" role="tab" aria-selected={activeTab === tab.id} aria-controls="site-search-tabpanel" onClick={() => setActiveTab(tab.id)}>{tab.label}<span>{countFor(tab.id)}</span></button>)}
          </div>
          <div id="site-search-tabpanel" className="site-search-tabpanel" role="tabpanel" aria-labelledby={`site-search-tab-${activeTab}`}>
            {loading && <p className="site-search-status">Searching…</p>}
            {error && <p className="site-search-status" role="alert">{error}</p>}
            {!loading && !error && countFor(activeTab) === 0 && <p className="site-search-status">No {activeTab === "all" ? "results" : `${activeTab} found`} for “{query.trim()}”.</p>}
            {(activeTab === "all" || activeTab === "courses") && courses.length > 0 && <section className="site-search-group" aria-label="Courses"><h2>Courses</h2>{courses.slice(0, activeTab === "all" ? 3 : 8).map(item => {
              const course = item.course;
              const href = course ? getCoursePath({ key: String(course.key), title: course.title }) : `${COURSE_CATALOG_PATH}?q=${encodeURIComponent(query.trim())}`;
              return <Link key={item.key} href={href} className="site-search-result" onClick={close}><BookOpen size={16} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.shortDescription ?? item.category ?? "Course"}</small></span></Link>;
            })}</section>}
            {(activeTab === "all" || activeTab === "tools") && tools.length > 0 && <section className="site-search-group" aria-label="Tools"><h2>Tools</h2>{tools.slice(0, activeTab === "all" ? 3 : 8).map(item => <Link key={item.id} href={item.route} className="site-search-result" onClick={close}><item.icon size={16} aria-hidden="true" /><span><strong>{item.name}</strong><small>{item.description}</small></span></Link>)}</section>}
            {(activeTab === "all" || activeTab === "library") && libraryHits.length > 0 && <section className="site-search-group" aria-label="Library"><h2>Library</h2>{libraryHits.slice(0, activeTab === "all" ? 3 : 12).map(hit => <Link key={`${hit.edition.id}:${hit.passage.id}`} href={libraryResultHref(hit, query.trim())} className="site-search-result" onClick={close}><BookOpen size={16} aria-hidden="true" /><span><strong>{hit.publication.title}</strong><small>{hit.node.title}{hit.snippet ? ` · ${hit.snippet}` : ""}</small></span></Link>)}</section>}
          </div>
        </section>
      )}
    </div>
  );
}
