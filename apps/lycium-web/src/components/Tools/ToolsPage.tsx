"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Atom, Layers3, Presentation, Search } from "lucide-react";
import Link from "next/link";
import CatalogFooter from "../CatalogFooter/CatalogFooter";
import { STUDIO_REGISTRY, UTILITY_ENTRIES } from "./toolRegistry";

export default function ToolsPage() {
  const [category, setCategory] = useState<"all" | "studios" | "utilities">("all");
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("category") === "utilities") setCategory("utilities");
  }, []);
  const normalizedQuery = query.trim().toLowerCase();
  const studioMatches = useMemo(() => new Set(STUDIO_REGISTRY.filter(item => `${item.name} ${item.description} ${item.subject}`.toLowerCase().includes(normalizedQuery)).map(item => item.id)), [normalizedQuery]);
  const utilityMatches = useMemo(() => UTILITY_ENTRIES.filter(item => `${item.name} ${item.description} ${item.subject}`.toLowerCase().includes(normalizedQuery)), [normalizedQuery]);
  const showStudio = (id: string) => category !== "utilities" && studioMatches.has(id);
  return (
    <div className="learner-page-shell">
      <main id="main-content" tabIndex={-1} className="learner-page-inner learner-directory-page">
        <header className="learner-directory-heading">
          <h1 className="learner-display-heading">Tools</h1>
          <p>Explore focused utilities and full interactive workspaces for learning.</p>
        </header>

        <div className="tools-directory-controls">
          <label className="tools-directory-search"><Search size={17}/><input type="search" aria-label="Search tools" placeholder="Search tools and utilities" value={query} onChange={event=>setQuery(event.target.value)}/></label>
          <div className="tools-category-switch" role="group" aria-label="Tool category">
            {(["all","studios","utilities"] as const).map(item=><button type="button" key={item} aria-pressed={category===item} onClick={()=>setCategory(item)}>{item==="all"?"All Tools":item==="studios"?"Studios":"Utilities"}</button>)}
          </div>
        </div>

        {category === "studios" && studioMatches.size === 0 && <p className="tools-no-results">No studios match this search.</p>}

        {category !== "utilities" && studioMatches.size > 0 && <section className="tools-directory" aria-labelledby="tools-directory-title">
          <h2 id="tools-directory-title" className="sr-only">Tool directory</h2>

          <Link
            href="/tools/graph"
            className="tools-link"
            hidden={!showStudio("orvane")}
            aria-labelledby="graphing-studio-title"
            aria-describedby="graphing-studio-summary"
          >
            <article className="tool-entry">
              <div className="tool-entry-preview">
                <svg className="tool-graph-preview" viewBox="0 0 320 160" role="img" aria-label="Graph preview with a quadratic curve and sine wave">
                  <path className="tool-graph-grid" d="M16 24.5H304M16 56.5H304M16 88.5H304M16 120.5H304M48.5 16V144M96.5 16V144M144.5 16V144M192.5 16V144M240.5 16V144M288.5 16V144" />
                  <path className="tool-graph-axis" d="M16 88.5H304M144.5 16V144" />
                  <path className="tool-graph-curve tool-graph-curve-a" d="M23 35C62 61 92 102 118 125C130 136 138 140 145 140C152 140 160 136 172 125C198 102 228 61 297 35" />
                  <path className="tool-graph-curve tool-graph-curve-b" d="M18 73C36 54 54 54 72 73S108 92 126 73S162 54 180 73S216 92 234 73S270 54 298 73" />
                  <circle className="tool-graph-point" cx="192" cy="101" r="4" />
                </svg>
              </div>
              <div className="tool-entry-content">
                <h3 id="graphing-studio-title">Orvane</h3>
                <p id="graphing-studio-summary">Free graphing calculator for functions, datasets, and regression models.</p>
                <span className="tool-entry-action" aria-hidden="true">
                  Open workspace <ArrowRight size={16} />
                </span>
              </div>
            </article>
          </Link>
          <Link href="/tools/flashcards" className="tools-link" hidden={!showStudio("flashcards")} aria-labelledby="flashcards-title" aria-describedby="flashcards-summary">
            <article className="tool-entry">
              <div className="tool-entry-preview tool-flashcards-preview" aria-hidden="true">
                <div className="tool-flashcard-shape tool-flashcard-back" />
                <div className="tool-flashcard-shape tool-flashcard-front"><Layers3 size={32} /></div>
              </div>
              <div className="tool-entry-content">
                <h3 id="flashcards-title">Flashcards</h3>
                <p id="flashcards-summary">Create study decks and practice recall with focused review sessions.</p>
                <span className="tool-entry-action" aria-hidden="true">Open workspace <ArrowRight size={16} /></span>
              </div>
            </article>
          </Link>
          <Link href="/tools/molecule" className="tools-link" hidden={!showStudio("molecule")} aria-labelledby="molecule-title" aria-describedby="molecule-summary">
            <article className="tool-entry">
              <div className="tool-entry-preview tool-molecule-preview" aria-hidden="true">
                <svg viewBox="0 0 300 160">
                  <defs>
                    <radialGradient id="tool-water-oxygen" cx="34%" cy="28%" r="72%"><stop offset="0" stopColor="#fb7185" /><stop offset=".48" stopColor="#dc3545" /><stop offset="1" stopColor="#9f1d2c" /></radialGradient>
                    <radialGradient id="tool-water-hydrogen" cx="35%" cy="28%" r="72%"><stop offset="0" stopColor="#ffffff" /><stop offset=".58" stopColor="#dbeafe" /><stop offset="1" stopColor="#8aa4c5" /></radialGradient>
                    <filter id="tool-water-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#111827" floodOpacity=".18" /></filter>
                  </defs>
                  <g className="tool-water-bonds" filter="url(#tool-water-shadow)"><line x1="129" y1="85" x2="80" y2="119" /><line x1="171" y1="85" x2="220" y2="119" /></g>
                  <g className="tool-water-atoms" filter="url(#tool-water-shadow)">
                    <circle className="tool-water-hydrogen" cx="65" cy="129" r="25" /><circle className="tool-water-hydrogen" cx="235" cy="129" r="25" />
                    <circle className="tool-water-oxygen" cx="150" cy="69" r="43" />
                    <ellipse className="tool-water-highlight" cx="136" cy="52" rx="13" ry="9" />
                  </g>
                  <g className="tool-water-electrons"><circle cx="125" cy="18" r="3" /><circle cx="135" cy="14" r="3" /><circle cx="165" cy="14" r="3" /><circle cx="175" cy="18" r="3" /></g>
                </svg>
              </div>
              <div className="tool-entry-content"><h3 id="molecule-title">Molecule Studio</h3><p id="molecule-summary">Construct Lewis structures with bonds, lone pairs, charges, formulas, and molar masses.</p><span className="tool-entry-action" aria-hidden="true">Open workspace <ArrowRight size={16} /></span></div>
            </article>
          </Link>
          <Link href="/tools/periodic-table" className="tools-link" hidden={!showStudio("periodic-table")} aria-labelledby="periodic-table-title" aria-describedby="periodic-table-summary">
            <article className="tool-entry">
              <div className="tool-entry-preview tool-periodic-preview" aria-hidden="true">
                <div className="tool-periodic-mini-grid">{["H","He","Li","Be","B","C","N","O","F","Ne","Na","Mg","Al","Si","P","S","Cl","Ar"].map((symbol,index) => <span key={symbol} data-accent={symbol === "O"}>{index + 1}<b>{symbol}</b></span>)}</div>
                <Atom className="tool-periodic-orbit" size={38} />
              </div>
              <div className="tool-entry-content"><h3 id="periodic-table-title">Periodic Table</h3><p id="periodic-table-summary">Explore elements, electron configurations, physical properties, and periodic trends.</p><span className="tool-entry-action" aria-hidden="true">Open reference <ArrowRight size={16} /></span></div>
            </article>
          </Link>
          <Link href="/tools/atom" className="tools-link" hidden={!showStudio("atom")} aria-labelledby="atom-studio-title" aria-describedby="atom-studio-summary">
            <article className="tool-entry"><div className="tool-entry-preview tool-atom-preview" aria-hidden="true"><svg viewBox="0 0 300 160"><g transform="translate(150 80)"><ellipse rx="90" ry="32"/><ellipse rx="90" ry="32" transform="rotate(60)"/><ellipse rx="90" ry="32" transform="rotate(120)"/><circle className="tool-atom-nucleus" r="25"/><circle className="tool-atom-electron" cx="90" r="6"/><circle className="tool-atom-electron" cx="-45" cy="-78" r="6"/></g></svg></div><div className="tool-entry-content"><h3 id="atom-studio-title">Atom Studio</h3><p id="atom-studio-summary">Construct atoms, isotopes, ions, electron configurations, and orbital diagrams.</p><span className="tool-entry-action" aria-hidden="true">Open workspace <ArrowRight size={16}/></span></div></article>
          </Link>
          <Link href="/tools/reaction" className="tools-link" hidden={!showStudio("reaction")} aria-labelledby="reaction-studio-title" aria-describedby="reaction-summary">
            <article className="tool-entry"><div className="tool-entry-preview tool-reaction-preview" aria-hidden="true"><svg viewBox="0 0 300 160"><g className="tool-reaction-molecules"><g transform="translate(46 50)"><circle className="oxygen" r="18"/><circle className="hydrogen" cx="-24" cy="20" r="12"/><circle className="hydrogen" cx="24" cy="20" r="12"/></g><g transform="translate(126 50)"><circle className="oxygen" cx="-13" r="17"/><circle className="oxygen" cx="13" r="17"/></g><path d="M164 50h45m-12-10 12 10-12 10"/><g transform="translate(246 50)"><circle className="oxygen" r="18"/><circle className="hydrogen" cx="-24" cy="20" r="12"/><circle className="hydrogen" cx="24" cy="20" r="12"/></g></g><g className="tool-reaction-bars"><rect x="40" y="112" width="48" height="9" rx="4"/><rect x="40" y="127" width="72" height="9" rx="4"/><rect x="188" y="112" width="48" height="9" rx="4"/><rect x="188" y="127" width="72" height="9" rx="4"/></g></svg></div><div className="tool-entry-content"><h3 id="reaction-studio-title">Reaction Studio</h3><p id="reaction-studio-summary">Build and balance chemical equations, explore limiting reactants, and calculate stoichiometric quantities.</p><span className="tool-entry-action" aria-hidden="true">Open workspace <ArrowRight size={16}/></span></div></article>
          </Link>
          <Link href="/tools/blackboard" className="tools-link" hidden={!showStudio("blackboard")} aria-labelledby="blackboard-title" aria-describedby="blackboard-summary">
            <article className="tool-entry"><div className="tool-entry-preview tool-blackboard-preview" aria-hidden="true"><svg viewBox="0 0 300 160"><g className="tool-blackboard-dots">{Array.from({length:55},(_,index)=><circle key={index} cx={30+(index%11)*24} cy={20+Math.floor(index/11)*28} r="1.3"/>)}</g><rect className="tool-blackboard-note" x="45" y="35" width="92" height="70" rx="8"/><text className="tool-blackboard-equation" x="91" y="76">E = mc²</text><path className="tool-blackboard-arrow" d="M145 70h42m-10-9 10 9-10 9"/><g className="tool-blackboard-molecule"><path d="M222 69l-27 22M238 69l27 22"/><circle className="oxygen" cx="230" cy="60" r="21"/><circle className="hydrogen" cx="191" cy="96" r="14"/><circle className="hydrogen" cx="269" cy="96" r="14"/></g><g className="tool-blackboard-toolbar-mini"><rect x="75" y="124" width="150" height="19" rx="9.5"/><circle cx="94" cy="133.5" r="4"/><path d="M116 137l9-9m-6 0 6 6"/><rect x="145" y="129" width="9" height="9" rx="1"/><path d="M174 138h12M180 128v12"/><circle cx="207" cy="133.5" r="5"/></g></svg></div><div className="tool-entry-content"><h3 id="blackboard-title">Blackboard</h3><p id="blackboard-summary">Draw, compose equations, and arrange scientific illustrations on an infinite educational canvas.</p><span className="tool-entry-action" aria-hidden="true">Open canvas <ArrowRight size={16}/></span></div></article>
          </Link>
          <Link href="/tools/slideshow" className="tools-link" hidden={!showStudio("slideshow")} aria-labelledby="slideshow-title" aria-describedby="slideshow-summary">
            <article className="tool-entry"><div className="tool-entry-preview tool-slideshow-preview" aria-hidden="true"><div className="slideshow-preview-slide"><Presentation size={30}/><span/><span/><span/></div><div className="slideshow-preview-thumbs"><i/><i/><i/></div></div><div className="tool-entry-content"><h3 id="slideshow-title">Slideshow</h3><p id="slideshow-summary">Build presentations with editable slides and scientific instrument illustrations.</p><span className="tool-entry-action" aria-hidden="true">Open presentation editor <ArrowRight size={16}/></span></div></article>
          </Link>
        </section>}
        {category !== "studios" && <section className="tools-utilities-section" aria-labelledby="tools-utilities-title">
          <header><div><h2 id="tools-utilities-title">Utilities</h2><p>Compact tools for quick calculations, conversions, and reference.</p></div></header>
          <div className="tools-utilities-list">{utilityMatches.map(item=><Link href={item.route} className="tools-utility-entry" key={item.id}><div className="tools-utility-icon"><item.icon size={20}/></div><div className="tools-utility-copy"><h3>{item.name}</h3><p>{item.description}</p><span>{item.subject}</span></div><span className="tools-utility-launch" aria-hidden="true">Open <ArrowRight size={15}/></span></Link>)}</div>
          {utilityMatches.length===0&&<p className="tools-no-results">No utilities match this search.</p>}
        </section>}
      </main>
      <CatalogFooter />
    </div>
  );
}
