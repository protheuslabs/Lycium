"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, ChevronDown, ChevronRight, ExternalLink, PanelLeftClose, PanelLeftOpen, Search, Type } from "lucide-react";
import type { LibraryContentNode } from "@lycium/contracts";
import { generalChemistryEdition, generalChemistryPublication } from "./libraryCatalog";
import "./library.css";

const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...allNodes(node.children ?? [])]);
const edition = generalChemistryEdition;
const publication = generalChemistryPublication;
const toc = edition.content;

function savePosition(publicationId: string, sectionId: string) {
  try { localStorage.setItem(`lycium-library-position-${publicationId}`, sectionId); } catch { /* private browsing may disable storage */ }
  const url = new URL(window.location.href);
  if (sectionId) { url.searchParams.set("book", publicationId); url.searchParams.set("section", sectionId); }
  else { url.searchParams.delete("book"); url.searchParams.delete("section"); }
  window.history.replaceState({}, "", url);
}

export default function LibraryWorkspace() {
  const [selectedSubject, setSelectedSubject] = useState("All subjects");
  const [query, setQuery] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [fontScale, setFontScale] = useState(1);
  const [bookmark, setBookmark] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(true);
  const [expanded, setExpanded] = useState<string[]>(["gc-chapter-1", "gc-chapter-2", "gc-chapter-3"]);
  const [citationCopied, setCitationCopied] = useState(false);
  const readerOpen = Boolean(sectionId);
  const nodes = useMemo(() => allNodes(toc), []);
  const selectedNode = nodes.find(node => node.id === sectionId) ?? null;
  const searchHits = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return nodes.filter(node => terms.some(term => node.title.toLowerCase().includes(term))).slice(0, 8);
  }, [nodes, query]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("book") !== publication.id) return;
    const requested = params.get("section");
    if (requested && nodes.some(node => node.id === requested)) setSectionId(requested);
    else {
      try { const saved = localStorage.getItem(`lycium-library-position-${publication.id}`); if (saved && nodes.some(node => node.id === saved)) setSectionId(saved); } catch { /* storage is optional */ }
    }
  }, [nodes]);

  useEffect(() => {
    if (!readerOpen) return;
    try { setBookmark(localStorage.getItem(`lycium-library-bookmark-${publication.id}`) === sectionId); } catch { setBookmark(false); }
  }, [readerOpen, sectionId]);

  const openNode = (node: LibraryContentNode) => { setSectionId(node.id); savePosition(publication.id, node.id); };
  const closeReader = () => { setSectionId(""); savePosition(publication.id, ""); };
  const toggleBookmark = () => {
    const next = !bookmark;
    setBookmark(next);
    try { if (next) localStorage.setItem(`lycium-library-bookmark-${publication.id}`, sectionId); else localStorage.removeItem(`lycium-library-bookmark-${publication.id}`); } catch { /* storage is optional */ }
  };
  const copyCitation = async () => {
    const citation = `${publication.authors.join(", ")}. ${publication.title}: ${publication.subtitle}. ${publication.publisher}, 2022. ${selectedNode?.title ?? ""}. ${publication.license.attribution} ${selectedNode?.sourceUrl ?? publication.sourceUrl}`;
    try { await navigator.clipboard.writeText(citation); setCitationCopied(true); window.setTimeout(() => setCitationCopied(false), 1800); } catch { setCitationCopied(false); }
  };

  if (readerOpen) {
    const currentIndex = nodes.findIndex(node => node.id === sectionId);
    const previous = nodes[currentIndex - 1];
    const next = nodes[currentIndex + 1];
    return <main id="main-content" className={`library-reader ${contentsOpen ? "has-toc" : "toc-collapsed"}`}>
      <header className="library-reader-bar">
        <button className="library-back-button" onClick={closeReader}><ArrowLeft size={16}/> Library</button>
        <strong>{publication.title}</strong>
        <div className="library-reader-actions">
          <button aria-label={contentsOpen ? "Hide table of contents" : "Show table of contents"} title={contentsOpen ? "Hide table of contents" : "Show table of contents"} onClick={() => setContentsOpen(value => !value)}>{contentsOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <label className="library-search-small"><Search size={15}/><input aria-label="Search this book's verified outline" placeholder="Search contents outline" value={query} onChange={event => setQuery(event.target.value)}/></label>
          <button aria-label="Decrease text size" title="Decrease text size" onClick={() => setFontScale(value => Math.max(.85, value - .1))}><Type size={15}/><span>−</span></button>
          <button aria-label="Increase text size" title="Increase text size" onClick={() => setFontScale(value => Math.min(1.5, value + .1))}><Type size={18}/><span>+</span></button>
          <button aria-label={bookmark ? "Remove bookmark" : "Bookmark this section"} title={bookmark ? "Remove bookmark" : "Bookmark this section"} aria-pressed={bookmark} onClick={toggleBookmark}><Bookmark size={16} fill={bookmark ? "currentColor" : "none"}/></button>
        </div>
      </header>
      <div className="library-reader-body">
        {contentsOpen && <aside className="library-toc" aria-label="Table of contents"><h2>Contents</h2>{toc.map(chapter => <div className="library-toc-group" key={chapter.id}><div className="library-toc-row"><button className="library-toc-expander" aria-label={`${expanded.includes(chapter.id) ? "Collapse" : "Expand"} ${chapter.title}`} onClick={() => setExpanded(items => items.includes(chapter.id) ? items.filter(item => item !== chapter.id) : [...items, chapter.id])}>{expanded.includes(chapter.id) ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}</button><button className={`library-toc-item is-chapter ${chapter.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(chapter)}>{chapter.title}</button></div>{expanded.includes(chapter.id) && chapter.children?.map(child => <button key={child.id} className={`library-toc-item is-child ${child.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(child)}><span className="library-toc-dot"/><span>{child.title}</span></button>)}</div>)}</aside>}
        <article className="library-reading-pane" style={{ "--library-reading-scale": fontScale } as React.CSSProperties}>
          <div className="library-reading-kicker">{selectedNode?.kind === "section" ? "SECTION" : "CHAPTER"} · GENERAL CHEMISTRY</div>
          <h1>{selectedNode?.title}</h1>
          <p className="library-reader-meta">LOUIS: The Louisiana Library Network · 2022</p>
          <div className="library-content-notice"><BookOpen size={20}/><div><strong>This reading edition is being prepared</strong><p>Lycium has verified the book record and contents outline. Its structured text and figures have not yet been imported, so this page links to the source edition instead of showing incomplete or reconstructed material.</p><a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Read this section in the original edition <ExternalLink size={14}/></a></div></div>
          <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a><p className="library-license-exception">The book states “except where otherwise noted”; chapter figures may carry separate licenses.</p></div>
          <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
        </article>
      </div>
      {query && <div className="library-search-results" role="status"><strong>Outline matches</strong>{searchHits.length ? searchHits.map(hit => <button key={hit.id} onClick={() => { openNode(hit); setQuery(""); }}>{hit.title}</button>) : <span>No matching titles in the verified outline.</span>}</div>}
    </main>;
  }

  const normalizedQuery = query.trim().toLowerCase();
  const outlineHits = normalizedQuery ? nodes.filter(node => node.title.toLowerCase().includes(normalizedQuery)).slice(0, 6) : [];
  const metadataMatch = `${publication.title} ${publication.subtitle} ${publication.authors.join(" ")} ${publication.publisher} ${publication.subjects.join(" ")} ${publication.tags?.join(" ")}`.toLowerCase().includes(normalizedQuery);
  const matchesQuery = !normalizedQuery || metadataMatch || outlineHits.length > 0;
  const hasSubject = selectedSubject === "All subjects" || publication.subjects.includes(selectedSubject);
  return <main id="main-content" className="library-catalog">
    <div className="library-catalog-inner">
      <header className="library-catalog-heading"><div><span className="library-eyebrow">LYCIUM LIBRARY</span><h1>Library</h1><p>Find trusted textbooks and learning resources.</p></div></header>
      <label className="library-search"><Search size={19}/><input type="search" aria-label="Search books, topics, authors, and subjects" placeholder="Search books, topics, authors, and subjects…" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <div className="library-subject-filters" aria-label="Filter by subject">{["All subjects", "Chemistry", "Mathematics", "Physics", "Biology", "Engineering"].map(subject => <button key={subject} aria-pressed={selectedSubject === subject} onClick={() => setSelectedSubject(subject)}>{subject}</button>)}</div>
      <section aria-labelledby="library-results-heading"><div className="library-section-heading"><h2 id="library-results-heading">{selectedSubject === "All subjects" ? "Open textbooks" : `${selectedSubject} textbooks`}</h2><span>{matchesQuery && hasSubject ? "1 verified title" : "No titles yet"}</span></div>
        {matchesQuery && hasSubject ? <><article className="library-book-card">
          <button className="library-book-open" onClick={() => openNode(toc[0]!)} aria-label={`Open ${publication.title}`}>
            <div className="library-book-cover"><span>LOUIS · 2022</span><strong>GENERAL<br/>CHEMISTRY</strong><div className="library-cover-orbit"><i/><i/><i/></div><small>FOR SCIENCE MAJORS</small></div>
            <div className="library-book-info"><strong>{publication.title}</strong><span>{publication.subtitle}</span><span>{publication.publisher} · 2022</span><span className="library-book-license">CC BY 4.0 · exceptions noted by source</span></div>
          </button>
          <div className="library-book-actions"><button className="library-open-button" onClick={() => openNode(toc[0]!)}>Open in Library <ArrowRight size={15}/></button><a href={publication.sourceUrl} target="_blank" rel="noreferrer">Original edition <ExternalLink size={14}/></a></div>
        </article>{outlineHits.length > 0 && <div className="library-topic-hits"><h3>Matching sections</h3>{outlineHits.map(hit => <button key={hit.id} onClick={() => openNode(hit)}>{hit.title}<ArrowRight size={14}/></button>)}</div>}</> : <div className="library-empty"><BookOpen size={24}/><strong>No matching books</strong><span>Try a different search or subject.</span></div>}
      </section>
      <footer className="library-catalog-footer"><span>Sources are cataloged with edition and license information.</span><a href={publication.sourceUrl} target="_blank" rel="noreferrer">View source publication <ExternalLink size={13}/></a></footer>
    </div>
  </main>;
}
