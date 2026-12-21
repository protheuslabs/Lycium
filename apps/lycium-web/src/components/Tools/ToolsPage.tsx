"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid, Search } from "lucide-react";
import Link from "next/link";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import { TOOL_REGISTRY, type ToolClassification } from "./toolRegistry";
import { TOOL_CATEGORIES, resolveToolCategory, resolveToolTags, type ToolCategoryId } from "./toolCategories";
import { APPLICATION_RELEASE_METADATA, applicationStatus, filterApplications, getPublicationRecommendation, isApplicationFeatureable, isReleaseVisible, type ApplicationCatalogSurface } from "../../releaseVisibility";
import ToolPreview from "./ToolPreview";
import PrimitiveValueReview from "./PrimitiveValueReview";

type CategoryFilter = "all" | ToolCategoryId;
type ListingFilter = "all" | ToolClassification;
const FEATURED_APPLICATION_IDS = ["code-playground", "text-to-speech-reader", "orvane", "molecule", "periodic-table"];

export default function ToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("all");
  const [classification, setClassification] = useState<ListingFilter>("all");
  const [query, setQuery] = useState("");
  const [catalogView, setCatalogView] = useState<"public" | "experimental" | "development">("public");
  const [earlyAccess, setEarlyAccess] = useState(false);
  const featuredCarouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setEarlyAccess(localStorage.getItem("lycium-early-access") === "true");
    sync();
    window.addEventListener("lycium-release-preferences", sync);
    window.addEventListener("storage", sync);
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("catalog");
    const requestedQuery = params.get("q");
    if (requestedQuery) setQuery(requestedQuery);
    if (requested === "experimental" && localStorage.getItem("lycium-early-access") === "true") setCatalogView("experimental");
    else if (requested === "development" && process.env.NODE_ENV !== "production") setCatalogView("development");
    return () => { window.removeEventListener("lycium-release-preferences", sync); window.removeEventListener("storage", sync); };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const catalogEntries = useMemo(() => {
    if (catalogView === "development") return [...TOOL_REGISTRY];
    if (!isReleaseVisible("tools")) return [];
    if (catalogView === "experimental") return filterApplications(TOOL_REGISTRY, item => item.id, "experimentalCatalog", undefined, { earlyAccess });
    return filterApplications(TOOL_REGISTRY, item => item.id, "toolsPage");
  }, [catalogView, earlyAccess]);
  const searchSurface: ApplicationCatalogSurface = catalogView === "development" ? "development" : catalogView === "experimental" ? "experimentalCatalog" : "search";
  const searchEntries = useMemo(() => catalogView === "development" ? [...TOOL_REGISTRY] : !isReleaseVisible("tools") ? [] : filterApplications(TOOL_REGISTRY, item => item.id, searchSurface, undefined, { earlyAccess }), [catalogView, searchSurface, earlyAccess]);
  const matches = useMemo(() => (normalizedQuery ? searchEntries : catalogEntries).filter(item => {
    const categoryId = resolveToolCategory(item.id, item.subject, item.name, item.description);
    const tags = resolveToolTags(item.id, item.subject, categoryId);
    const matchesCategory = selectedCategory === "all" || categoryId === selectedCategory;
    const matchesType = classification === "all" || item.classification === classification;
    const matchesQuery = !normalizedQuery || `${item.name} ${item.description} ${item.subject} ${tags.join(" ")}`.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesType && matchesQuery;
  }), [catalogEntries, classification, normalizedQuery, searchEntries, selectedCategory]);

  const visibleFeatured = FEATURED_APPLICATION_IDS
    .map(id => catalogEntries.find(item => item.id === id))
    .filter((item): item is (typeof TOOL_REGISTRY)[number] => Boolean(item && matches.some(match => match.id === item.id) && isApplicationFeatureable(item.id)));

  const groupedTools = TOOL_CATEGORIES.map(group => ({
    id: group.id,
    name: group.label,
    tools: matches.filter(item => resolveToolCategory(item.id, item.subject, item.name, item.description) === group.id),
  })).filter(group => group.tools.length > 0);

  const scrollFeatured = (direction: -1 | 1) => {
    const carousel = featuredCarouselRef.current;
    if (!carousel) return;
    const firstSlide = carousel.querySelector<HTMLElement>(".tools-featured-card");
    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    carousel.scrollBy({ left: direction * ((firstSlide?.offsetWidth ?? carousel.clientWidth * 0.8) + gap), behavior: "smooth" });
  };

  return (
    <div className="learner-page-shell">
      <main id="main-content" tabIndex={-1} className="learner-page-inner learner-directory-page tools-page">
        <header className="tools-page-header" style={{ marginBottom: "12px", textAlign: "center" }}>
          <h1 id="tools-launcher-title" className="learner-display-heading">Powerful tools for whatever you&apos;re working on.</h1>
        </header>

        <label className="tools-directory-search tools-page-search" style={{ marginBottom: "18px", border: "1px solid var(--lycium-color-border)", borderRadius: "var(--lycium-radius-search, 999px)" }}>
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Search tools" placeholder="Find a tool…" value={query} onChange={event => setQuery(event.target.value)} />
        </label>

        <div className="tools-release-preference">
          <label><input type="checkbox" checked={earlyAccess} onChange={event => {
            const value = event.target.checked; localStorage.setItem("lycium-early-access", String(value));
            setEarlyAccess(value); if (!value) setCatalogView("public");
            window.dispatchEvent(new Event("lycium-release-preferences"));
          }}/> Enable early access</label>
          {earlyAccess && <><button type="button" onClick={() => setCatalogView(catalogView === "experimental" ? "public" : "experimental")}>{catalogView === "experimental" ? "Return to public catalog" : "Browse early access"}</button>
          <a href="https://github.com/protheuslabs/Lycium/issues" target="_blank" rel="noopener noreferrer">Give feedback</a></>}
          {catalogView === "experimental" && <p>Early-access applications may have limitations.</p>}
        </div>
        {catalogView === "development" && <PrimitiveValueReview />}
        {catalogView === "development" && <details className="tools-publication-review">
          <summary>Publication review recommendations ({TOOL_REGISTRY.length})</summary>
          <p>Recommendations are evidence prompts for human review. They never change publication status automatically.</p>
          <ul>{TOOL_REGISTRY.map(item => {
            const recommendation = getPublicationRecommendation(item.id, APPLICATION_RELEASE_METADATA);
            return <li key={item.id}><strong>{item.name}</strong>: {applicationStatus(item.id, APPLICATION_RELEASE_METADATA)}; recommended {recommendation.recommendedStatus}. {recommendation.reasons[0]}</li>;
          })}</ul>
        </details>}

        <section className="tools-explore-section" aria-labelledby="tools-explore-title">
          <div className="tools-marketplace-layout">
            <aside className="tools-sidebar" aria-label="Tool categories">
              <nav className="tools-sidebar-nav">
                <button
                  type="button"
                  aria-pressed={selectedCategory === "all"}
                  onClick={() => setSelectedCategory("all")}
                  className="tools-sidebar-btn"
                >
                  <LayoutGrid size={15} aria-hidden="true" />
                  <span>All tools</span>
                </button>
                <div className="tools-sidebar-divider" />
                {TOOL_CATEGORIES.map(option => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selectedCategory === option.id}
                    onClick={() => setSelectedCategory(option.id)}
                    className="tools-sidebar-btn"
                  >
                    {option.label}
                  </button>
                ))}
              </nav>
            </aside>

            <div className="tools-marketplace-main">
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
                  <div className="tools-section-heading tools-featured-heading">
                    <h2 id="tools-featured-title">Featured applications</h2>
                    <div className="tools-carousel-controls" role="group" aria-label="Featured application controls">
                      <button type="button" aria-label="Previous featured applications" onClick={() => scrollFeatured(-1)}><ArrowLeft size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label="Next featured applications" onClick={() => scrollFeatured(1)}><ArrowRight size={16} aria-hidden="true" /></button>
                    </div>
                  </div>
                  <div className="tools-featured-track" role="region" aria-roledescription="carousel" aria-label="Featured applications" ref={featuredCarouselRef} tabIndex={0}>
                    {visibleFeatured.map((item, index) => (
                      <Link href={item.route} className={`tools-featured-card${item.id === "orvane" ? " is-spotlight" : ""}`} key={item.id} aria-roledescription="slide" aria-label={`${index + 1} of ${visibleFeatured.length}: ${item.name}`}>
                        <ToolPreview id={item.id} />
                        <div className="tools-featured-copy">
                          <h3>{item.name}</h3>
                          <p>{item.description}</p>
                          <span>{item.id === "orvane" ? "Open workspace" : item.classification === "utility" ? "Open utility" : "Studio"}<ArrowRight size={14} aria-hidden="true" /></span>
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
