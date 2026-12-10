"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import { TOOL_REGISTRY, type ToolClassification } from "./toolRegistry";
import { filterReleaseVisible, isReleaseVisible } from "../../releaseVisibility";
import ToolPreview from "./ToolPreview";

const SUBJECTS = ["All subjects", "Mathematics", "Chemistry", "Engineering", "Business & Finance", "Data & Analysis", "General", "Study & teaching"] as const;
type SubjectFilter = (typeof SUBJECTS)[number];
type ListingFilter = "all" | ToolClassification;
const FEATURED_STUDIO_IDS = ["orvane", "molecule", "periodic-table"];
const DISCOVERABLE_TOOL_REGISTRY = isReleaseVisible("tools") ? filterReleaseVisible(TOOL_REGISTRY, item => item.id) : [];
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

function subjectsForTool(subject: string): string[] {
  if (subject === "Science") return ["General"];
  if (["Study", "Learning", "Creative", "Study & Teaching"].includes(subject)) return ["Study & teaching"];
  return [subject];
}

export default function ToolsPage() {
  const [subject, setSubject] = useState<SubjectFilter>("All subjects");
  const [classification, setClassification] = useState<ListingFilter>("all");
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("category") === "utilities") setClassification("utility");
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const matches = useMemo(() => DISCOVERABLE_TOOL_REGISTRY.filter(item => {
    const matchesSubject = subject === "All subjects" || subjectsForTool(item.subject).includes(subject);
    const matchesType = classification === "all" || item.classification === classification;
    const matchesQuery = !normalizedQuery || `${item.name} ${item.description} ${item.subject}`.toLowerCase().includes(normalizedQuery);
    return matchesSubject && matchesType && matchesQuery;
  }), [classification, normalizedQuery, subject]);

  const visibleFeatured = FEATURED_STUDIO_IDS
    .map(id => DISCOVERABLE_TOOL_REGISTRY.find(item => item.id === id))
    .filter((item): item is (typeof TOOL_REGISTRY)[number] => Boolean(item && matches.some(match => match.id === item.id)));

  const showQuickAccess = classification === "all" && subject === "All subjects" && !normalizedQuery;
  const launcherTools = LAUNCHER_TOOLS.map(launcher => ({
    ...launcher,
    tool: DISCOVERABLE_TOOL_REGISTRY.find(item => item.id === launcher.id),
  })).filter((item): item is typeof item & { tool: (typeof TOOL_REGISTRY)[number] } => Boolean(item.tool));
  const groupedTools = SUBJECTS.slice(1).map(group => ({
    name: group,
    tools: matches.filter(item => subjectsForTool(item.subject).includes(group)),
  })).filter(group => group.tools.length > 0);

  return (
    <div className="learner-page-shell">
      <main id="main-content" tabIndex={-1} className="learner-page-inner learner-directory-page tools-page">
        <section className="tools-launcher" aria-labelledby="tools-launcher-title">
          <p className="tools-launcher-kicker">LYCIUM</p>
          <h1 id="tools-launcher-title" className="learner-display-heading">Everything you need to study.</h1>
          <p className="tools-launcher-description">Free calculators, scientific simulations, flashcards, focus timers, and academic tools. All in one place.</p>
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

        {visibleFeatured.length > 0 && classification !== "utility" && <section className="tools-featured-section" aria-labelledby="tools-featured-title">
          <div className="tools-section-heading"><h2 id="tools-featured-title">Featured studios</h2></div>
          <div className="tools-featured-grid">
            {visibleFeatured.map(item => <Link href={item.route} className={`tools-featured-card${item.id === "orvane" ? " is-spotlight" : ""}`} key={item.id}>
              <ToolPreview id={item.id} />
              <div className="tools-featured-copy"><h3>{item.name}</h3><p>{item.description}</p><span>{item.id === "orvane" ? "Open workspace" : "Studio"}<ArrowRight size={14} aria-hidden="true" /></span></div>
            </Link>)}
          </div>
        </section>}

        <section className="tools-explore-section" aria-labelledby="tools-explore-title">
          <div className="tools-section-heading tools-explore-heading">
            <h2 id="tools-explore-title">Explore tools</h2>
            <span>{matches.length} {matches.length === 1 ? "tool" : "tools"}</span>
          </div>
          <div className="tools-filter-row">
            <div className="tools-subject-filters" role="group" aria-label="Filter by subject">
              {SUBJECTS.map(option => <button key={option} type="button" aria-pressed={subject === option} onClick={() => setSubject(option)}>{option}</button>)}
            </div>
            <div className="tools-type-filters" role="group" aria-label="Filter by tool type">
              {(["all", "studio", "utility"] as const).map(option => <button key={option} type="button" aria-pressed={classification === option} onClick={() => setClassification(option)}>{option === "all" ? "All" : option === "studio" ? "Studios" : "Utilities"}</button>)}
            </div>
          </div>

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
                          <ToolPreview id={item.id} />
                          <div className="tools-tile-expanded-body">
                            <div className="tools-tile-expanded-head">
                              <span className="tools-compact-icon"><item.icon size={17} aria-hidden="true" /></span>
                              <strong>{item.name}</strong>
                              <small>{item.classification === "studio" ? "Studio" : "App"}</small>
                            </div>
                            <p>{item.description}</p>
                            <span className="tools-tile-cta">Open workspace <ArrowRight size={14} aria-hidden="true" /></span>
                          </div>
                        </Link>
                      );
                    }
                    if (item.tileSize === "standard") {
                      return (
                        <Link href={item.route} className="tools-tile tools-tile-standard" data-tile-size="standard" key={item.id}>
                          <span className="tools-compact-icon"><item.icon size={17} aria-hidden="true" /></span>
                          <span className="tools-compact-copy"><strong>{item.name}</strong><span>{item.description}</span></span>
                          <ArrowRight className="tools-compact-arrow" size={15} aria-hidden="true" />
                        </Link>
                      );
                    }
                    return (
                      <Link href={item.route} className="tools-tile tools-tile-compact" data-tile-size="compact" key={item.id} title={item.description}>
                        <span className="tools-compact-icon"><item.icon size={16} aria-hidden="true" /></span>
                        <strong>{item.name}</strong>
                      </Link>
                    );
                  })}</div>
                </section>
              );
            })}
          </div> : <p className="tools-no-results">No tools match these filters.</p>}
        </section>
      </main>
      <CatalogFooter />
    </div>
  );
}
