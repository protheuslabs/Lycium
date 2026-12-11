"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, LayoutGrid, Search } from "lucide-react";
import Link from "next/link";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import { TOOL_REGISTRY, type ToolClassification } from "./toolRegistry";
import { TOOL_CATEGORIES, resolveToolCategory, resolveToolTags, type ToolCategoryId } from "./toolCategories";
import { APPLICATION_RELEASE_METADATA, applicationStatus, filterApplications, getPublicationRecommendation, isReleaseVisible, type ApplicationCatalogSurface } from "../../releaseVisibility";
import ToolPreview from "./ToolPreview";

type CategoryFilter = "all" | ToolCategoryId;
type ListingFilter = "all" | ToolClassification;
const FEATURED_STUDIO_IDS = ["orvane", "molecule", "periodic-table"];
const LAUNCHER_TOOLS = [
  { id: "pomodoro-timer", label: "Focus Timer" },
  { id: "flashcards", label: "Flashcards" },
  { id: "orvane", label: "Graphing Calculator" },
  { id: "molecule", label: "Molecule Studio" },
  { id: "gpa-calculator", label: "GPA Calculator" },
  { id: "equation-balancer", label: "Equation Balancer" },
  { id: "periodic-table", label: "Periodic Table" },
  { id: "study-radio", label: "Study Radio" },
  { id: "scientific-calculator", label: "Scientific Calculator" },
] as const;

export default function ToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("all");
  const [classification, setClassification] = useState<ListingFilter>("all");
  const [query, setQuery] = useState("");
  const [catalogView, setCatalogView] = useState<"public" | "experimental" | "development">("public");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("catalog");
    if (requested === "experimental") setCatalogView("experimental");
    else if (requested === "development" && process.env.NODE_ENV !== "production") setCatalogView("development");
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const catalogEntries = useMemo(() => {
    if (catalogView === "development") return [...TOOL_REGISTRY];
    if (!isReleaseVisible("tools")) return [];
    if (catalogView === "experimental") return filterApplications(TOOL_REGISTRY, item => item.id, "experimentalCatalog");
    return filterApplications(TOOL_REGISTRY, item => item.id, "toolsPage");
  }, [catalogView]);
  const searchSurface: ApplicationCatalogSurface = catalogView === "development" ? "development" : catalogView === "experimental" ? "experimentalCatalog" : "search";
  const searchEntries = useMemo(() => catalogView === "development" ? [...TOOL_REGISTRY] : !isReleaseVisible("tools") ? [] : filterApplications(TOOL_REGISTRY, item => item.id, searchSurface), [catalogView, searchSurface]);
  const matches = useMemo(() => (normalizedQuery ? searchEntries : catalogEntries).filter(item => {
    const categoryId = resolveToolCategory(item.id, item.subject, item.name, item.description);
    const tags = resolveToolTags(item.id, item.subject, categoryId);
    const matchesCategory = selectedCategory === "all" || categoryId === selectedCategory;
    const matchesType = classification === "all" || item.classification === classification;
    const matchesQuery = !normalizedQuery || `${item.name} ${item.description} ${item.subject} ${tags.join(" ")}`.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesType && matchesQuery;
  }), [catalogEntries, classification, normalizedQuery, searchEntries, selectedCategory]);

  const visibleFeatured = FEATURED_STUDIO_IDS
    .map(id => catalogEntries.find(item => item.id === id))
    .filter((item): item is (typeof TOOL_REGISTRY)[number] => Boolean(item && matches.some(match => match.id === item.id)));

  const showQuickAccess = catalogView === "public" && classification === "all" && selectedCategory === "all" && !normalizedQuery;
  const launcherTools = LAUNCHER_TOOLS.map(launcher => ({
    ...launcher,
    tool: catalogEntries.find(item => item.id === launcher.id),
  })).filter((item): item is typeof item & { tool: (typeof TOOL_REGISTRY)[number] } => Boolean(item.tool));
  const groupedTools = TOOL_CATEGORIES.map(group => ({
    id: group.id,
    name: group.label,
    tools: matches.filter(item => resolveToolCategory(item.id, item.subject, item.name, item.description) === group.id),
  })).filter(group => group.tools.length > 0);

  return (
    <div className="learner-page-shell">
      <main id="main-content" tabIndex={-1} className="learner-page-inner learner-directory-page tools-page">
        <section className="tools-launcher" aria-labelledby="tools-launcher-title">
          <p className="tools-launcher-kicker">LYCIUM</p>
          <h1 id="tools-launcher-title" className="learner-display-heading">Everything you need to study.</h1>
          <p className="tools-launcher-description">Free calculators, scientific simulations, flashcards, focus timers, and academic tools. All in one place.</p>
          <nav aria-label="Application catalog views">
            <Link href="/tools" aria-current={catalogView === "public" ? "page" : undefined}>Published</Link>{" · "}
            <Link href="/tools?catalog=experimental" aria-current={catalogView === "experimental" ? "page" : undefined}>Experimental</Link>
            {process.env.NODE_ENV !== "production" && <>{" · "}<Link href="/tools?catalog=development" aria-current={catalogView === "development" ? "page" : undefined}>Development catalog</Link></>}
          </nav>
          <label className="tools-directory-search tools-page-search">
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Search tools" placeholder="Find a study tool…" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          {showQuickAccess && <nav className="tools-launcher-grid" aria-label="Popular study tools">
            {launcherTools.map(({ id, label, tool }) => <Link href={tool.route} className="tools-launcher-link" key={id}>
              <tool.icon size={19} aria-hidden="true" /><span>{label}</span>
            </Link>)}
          </nav>}
          {showQuickAccess && <p className="tools-launcher-footnote">Free · No account required for public tools</p>}
        </section>

        {catalogView === "development" && <details className="tools-publication-review">
          <summary>Publication review recommendations ({TOOL_REGISTRY.length})</summary>
          <p>Recommendations are evidence prompts for human review. They never change publication status automatically.</p>
          <ul>{TOOL_REGISTRY.map(item => {
            const recommendation = getPublicationRecommendation(item.id, APPLICATION_RELEASE_METADATA);
            return <li key={item.id}><strong>{item.name}</strong>: {applicationStatus(item.id, APPLICATION_RELEASE_METADATA)}; recommended {recommendation.recommendedStatus}. {recommendation.reasons[0]}</li>;
          })}</ul>
        </details>}

        <section className="tools-explore-section" aria-labelledby="tools-explore-title">
          <div className="flex flex-col gap-8 md:flex-row md:items-start">
            <aside className="w-full shrink-0 md:w-56" aria-label="Tool categories">
              <nav className="flex gap-1 overflow-x-auto pb-2 md:sticky md:top-20 md:flex-col md:overflow-visible md:pb-0">
                <button
                  type="button"
                  aria-pressed={selectedCategory === "all"}
                  onClick={() => setSelectedCategory("all")}
                  className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                    selectedCategory === "all"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
                  }`}
                >
                  <LayoutGrid size={15} aria-hidden="true" />
                  <span>All tools</span>
                </button>
                <div className="my-1.5 hidden border-t border-slate-200 md:block dark:border-slate-800" />
                {TOOL_CATEGORIES.map(option => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selectedCategory === option.id}
                    onClick={() => setSelectedCategory(option.id)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                      selectedCategory === option.id
                        ? "bg-slate-900 font-medium text-white dark:bg-white dark:text-slate-900"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </nav>
            </aside>

            <div className="min-w-0 flex-1 space-y-8">
              <div className="tools-section-heading tools-explore-heading">
                <div className="tools-type-filters" role="group" aria-label="Filter by tool type">
                  {(["all", "studio", "utility"] as const).map(option => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={classification === option}
                      onClick={() => setClassification(option)}
                    >
                      {option === "all" ? "All" : option === "studio" ? "Studios" : "Utilities"}
                    </button>
                  ))}
                </div>
                <span className="text-sm text-slate-500">{matches.length} {matches.length === 1 ? "tool" : "tools"}</span>
              </div>

              {visibleFeatured.length > 0 && classification !== "utility" && selectedCategory === "all" && !normalizedQuery && (
                <section className="tools-featured-section" aria-labelledby="tools-featured-title">
                  <div className="tools-section-heading"><h2 id="tools-featured-title">Featured applications</h2></div>
                  <div className="tools-featured-grid">
                    {visibleFeatured.map(item => (
                      <Link href={item.route} className={`tools-featured-card${item.id === "orvane" ? " is-spotlight" : ""}`} key={item.id}>
                        <ToolPreview id={item.id} />
                        <div className="tools-featured-copy">
                          <h3>{item.name}</h3>
                          <p>{item.description}</p>
                          <span>{item.id === "orvane" ? "Open workspace" : "Studio"}<ArrowRight size={14} aria-hidden="true" /></span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {groupedTools.length > 0 ? <div className="tools-subject-groups">
            {groupedTools.map(group => {
              const rank = { expanded: 0, standard: 1, compact: 2 } as const;
              const sorted = [...group.tools].sort((a, b) => rank[a.tileSize] - rank[b.tileSize]);
              return (
                <section className="tools-subject-group" key={group.name} aria-labelledby={`tools-subject-${group.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>
                  <header><h3 id={`tools-subject-${group.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>{group.name}</h3><span>{group.tools.length} {group.tools.length === 1 ? "tool" : "tools"}</span></header>
                  <div className="tools-bento-grid">{sorted.map(item => {
                    if (item.tileSize === "expanded") {
                      return (
                        <Link href={item.route} className="tools-tile tools-tile-expanded" data-tile-size="expanded" key={item.id}>
                          <div className="tools-tile-expanded-body">
                            <div className="tools-tile-expanded-head">
                              <span className="tools-compact-icon"><item.icon size={15} aria-hidden="true" /></span>
                              <strong>{item.name}</strong>
                              <small>Studio</small>
                            </div>
                            <p>{item.description}</p>
                            <span className="tools-tile-cta">Open <ArrowRight size={13} aria-hidden="true" /></span>
                          </div>
                          <ToolPreview id={item.id} />
                        </Link>
                      );
                    }
                    if (item.tileSize === "standard") {
                      return (
                        <Link href={item.route} className="tools-tile tools-tile-standard" data-tile-size="standard" key={item.id}>
                          <span className="tools-compact-icon"><item.icon size={16} aria-hidden="true" /></span>
                          <span className="tools-compact-copy"><strong>{item.name}</strong><span>{item.description}</span></span>
                          <ArrowRight className="tools-compact-arrow" size={14} aria-hidden="true" />
                        </Link>
                      );
                    }
                    return (
                      <Link href={item.route} className="tools-tile tools-tile-compact" data-tile-size="compact" key={item.id} title={item.description}>
                        <span className="tools-compact-icon"><item.icon size={15} aria-hidden="true" /></span>
                        <strong>{item.name}</strong>
                      </Link>
                    );
                  })}</div>
                </section>
              );
            })}
          </div> : <p className="tools-no-results">No tools match these filters.</p>}
            </div>
          </div>
        </section>
      </main>
      <CatalogFooter />
    </div>
  );
}
