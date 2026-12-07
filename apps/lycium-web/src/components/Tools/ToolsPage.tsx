"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import { DEFAULT_QUICK_TOOLS_PREFERENCES, orderQuickTools, readQuickToolsPreferences, type QuickToolsPreferences } from "../Utilities/quickToolsPreferences";
import { UTILITY_REGISTRY } from "../Utilities/utilityRegistry";
import { TOOL_REGISTRY, type ToolClassification } from "./toolRegistry";
import ToolPreview from "./ToolPreview";

const SUBJECTS = ["All subjects", "Mathematics", "Chemistry", "Engineering", "Business & Finance", "Data & Analysis", "General", "Study & teaching"] as const;
type SubjectFilter = (typeof SUBJECTS)[number];
type ListingFilter = "all" | ToolClassification;
const FEATURED_STUDIO_IDS = ["orvane", "molecule", "periodic-table"];
const QUICK_UTILITY_IDS = ["scientific-calculator", "unit-converter", "element-lookup"];

function subjectsForTool(subject: string): string[] {
  if (subject === "Science") return ["General"];
  if (["Study", "Learning", "Creative", "Study & Teaching"].includes(subject)) return ["Study & teaching"];
  return [subject];
}

export default function ToolsPage() {
  const [subject, setSubject] = useState<SubjectFilter>("All subjects");
  const [classification, setClassification] = useState<ListingFilter>("all");
  const [query, setQuery] = useState("");
  const [preferences, setPreferences] = useState<QuickToolsPreferences>(DEFAULT_QUICK_TOOLS_PREFERENCES);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("category") === "utilities") setClassification("utility");
    const refresh = () => setPreferences(readQuickToolsPreferences(UTILITY_REGISTRY.map(item => item.id)));
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("lycium:quicktoolschange", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("lycium:quicktoolschange", refresh);
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const matches = useMemo(() => TOOL_REGISTRY.filter(item => {
    const matchesSubject = subject === "All subjects" || subjectsForTool(item.subject).includes(subject);
    const matchesType = classification === "all" || item.classification === classification;
    const matchesQuery = !normalizedQuery || `${item.name} ${item.description} ${item.subject}`.toLowerCase().includes(normalizedQuery);
    return matchesSubject && matchesType && matchesQuery;
  }), [classification, normalizedQuery, subject]);

  const visibleFeatured = FEATURED_STUDIO_IDS
    .map(id => TOOL_REGISTRY.find(item => item.id === id))
    .filter((item): item is (typeof TOOL_REGISTRY)[number] => Boolean(item && matches.some(match => match.id === item.id)));

  const orderedQuickUtilities = orderQuickTools(
    UTILITY_REGISTRY.map(item => item.id),
    preferences,
    QUICK_UTILITY_IDS,
  );
  const quickUtilityIds = [...orderedQuickUtilities, ...QUICK_UTILITY_IDS.filter(id => !orderedQuickUtilities.includes(id))].slice(0, 3);
  const quickUtilities = quickUtilityIds
    .map(id => UTILITY_REGISTRY.find(item => item.id === id))
    .filter((item): item is (typeof UTILITY_REGISTRY)[number] => Boolean(item && matches.some(match => match.id === item.id)));
  const showQuickAccess = classification === "all" && subject === "All subjects" && !normalizedQuery;
  const quickStudio = TOOL_REGISTRY.find(item => item.id === "orvane");
  const groupedTools = SUBJECTS.slice(1).map(group => ({
    name: group,
    tools: matches.filter(item => subjectsForTool(item.subject).includes(group)),
  })).filter(group => group.tools.length > 0);

  return (
    <div className="learner-page-shell">
      <main id="main-content" tabIndex={-1} className="learner-page-inner learner-directory-page tools-page">
        <header className="tools-page-heading">
          <h1 className="learner-display-heading">Tools</h1>
          <p>Your workspace for learning, calculation, and exploration.</p>
        </header>

        <label className="tools-directory-search tools-page-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Search tools" placeholder="Search educational tools…" value={query} onChange={event => setQuery(event.target.value)} />
        </label>

        {showQuickAccess && <section className="tools-quick-access" aria-labelledby="tools-quick-title">
          <div className="tools-section-heading tools-quick-heading">
            <h2 id="tools-quick-title">Quick access</h2>
            <span>Everyday utilities</span>
          </div>
          <div className="tools-quick-grid">
            {quickUtilities.map(item => <Link href={item.route} className="tools-quick-link" key={item.id}>
              <item.icon size={16} aria-hidden="true" /><span>{item.name}</span>
            </Link>)}
            {quickStudio && <Link href={quickStudio.route} className="tools-quick-link">
              <quickStudio.icon size={16} aria-hidden="true" /><span>{quickStudio.name}</span>
            </Link>}
          </div>
        </section>}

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
            {groupedTools.map(group => <section className="tools-subject-group" key={group.name} aria-labelledby={`tools-subject-${group.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>
              <header><h3 id={`tools-subject-${group.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>{group.name}</h3><span>{group.tools.length} {group.tools.length === 1 ? "tool" : "tools"}</span></header>
              <div className="tools-compact-grid">{group.tools.map(item => <Link href={item.route} className="tools-compact-card" key={item.id}>
                <span className="tools-compact-icon"><item.icon size={17} aria-hidden="true" /></span>
                <span className="tools-compact-copy"><strong>{item.name}</strong><span>{item.description}</span><small>{item.classification === "studio" ? "Studio" : "Utility"}</small></span>
                <ArrowRight className="tools-compact-arrow" size={15} aria-hidden="true" />
              </Link>)}</div>
            </section>)}
          </div> : <p className="tools-no-results">No tools match these filters.</p>}
        </section>
      </main>
      <CatalogFooter />
    </div>
  );
}
