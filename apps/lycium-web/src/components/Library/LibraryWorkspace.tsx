"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, ChevronDown, ChevronRight, ExternalLink, PanelLeftClose, PanelLeftOpen, Search, Type } from "lucide-react";
import type { LibraryContentBlock, LibraryContentNode, LibraryEdition, LibraryPublication } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import "./library.css";

const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...allNodes(node.children ?? [])]);

function savePosition(publicationId: string, sectionId: string) {
  try { localStorage.setItem(`lycium-library-position-${publicationId}`, sectionId); } catch { /* Local reading history is optional. */ }
  const url = new URL(window.location.href);
  if (sectionId) { url.searchParams.set("book", publicationId); url.searchParams.set("section", sectionId); }
  else { url.searchParams.delete("book"); url.searchParams.delete("section"); }
  window.history.replaceState({}, "", url);
}

function ContentBlock({ block, assets }: { block: LibraryContentBlock; assets: LibraryEdition["assets"] }) {
  const id = { id: block.id };
  if (block.type === "heading") return <h2 {...id} className={`library-text-heading level-${block.level ?? 2}`}>{block.text}</h2>;
  if (block.type === "equation") return <div {...id} className="library-equation">{block.text}</div>;
  if (block.type === "list") return <ul {...id} className="library-text-list">{(block.items ?? []).map((item, index) => <li key={index}>{item}</li>)}</ul>;
  if (block.type === "learning-objectives") return <aside {...id} className="library-learning-objectives"><strong>Learning objectives</strong><p>{block.text}</p></aside>;
  if (block.type === "table") return <div {...id} className="library-table-wrap">{block.caption && <strong>{block.caption}</strong>}{block.rows.length ? <table><thead><tr>{(block.headers ?? []).map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead><tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table> : <p>{block.sourceText}</p>}{block.note && <small>{block.note}</small>}</div>;
  if (block.type === "figure") {
    const asset = assets.find(item => item.id === block.assetId);
    return <figure {...id} className="library-local-figure">{asset ? <img src={libraryAssetUrl(asset.path)} alt={asset.alt ?? block.caption ?? "Textbook figure"} loading="lazy"/> : <div className="library-figure-unavailable"><BookOpen size={20}/><span>Figure image is not included in this text edition.</span></div>}{block.caption && <figcaption>{block.caption}</figcaption>}{block.note && <small>{block.note}</small>}{asset?.attribution && <small>{asset.attribution}</small>}</figure>;
  }
  if (block.type === "worked-example" || block.type === "exercise" || block.type === "solution") return <aside {...id} className={`library-worked-example is-${block.type}`}><strong>{block.type === "worked-example" ? "Worked example" : block.type === "exercise" ? "Exercise" : "Solution"}</strong><p>{block.text}</p></aside>;
  if (block.type === "generic" && block.note) return <aside {...id} className="library-asset-note"><strong>{block.text?.split(" ").slice(0, 2).join(" ")}</strong><span>{block.text}</span><small>{block.note}</small></aside>;
  return <p {...id} className={block.type === "generic" ? "library-generic-block" : "library-text-paragraph"}>{block.text}</p>;
}

export default function LibraryWorkspace() {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [publicationId, setPublicationId] = useState("");
  const [edition, setEdition] = useState<LibraryEdition | null>(null);
  const [toc, setToc] = useState<LibraryContentNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All subjects");
  const [query, setQuery] = useState("");
  const [searchHits, setSearchHits] = useState<LibrarySearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [sectionContent, setSectionContent] = useState<LibraryContentNode | null>(null);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [bookmark, setBookmark] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(true);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [citationCopied, setCitationCopied] = useState(false);
  const [focusAnchor, setFocusAnchor] = useState("");
  const readerOpen = Boolean(sectionId);
  const publication = publications.find(item => item.id === publicationId) ?? null;
  const nodes = useMemo(() => allNodes(toc), [toc]);
  const selectedNode = nodes.find(node => node.id === sectionId) ?? null;
  const readingNodes = nodes.filter(node => Boolean(node.contentPath));

  useEffect(() => {
    let live = true;
    libraryRepository.listPublications().then(items => {
      if (!live) return;
      setPublications(items);
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("book");
      setPublicationId(items.some(item => item.id === requested) ? requested! : items[0]?.id ?? "");
      setLoading(false);
    }).catch(error => { if (live) { setLoadError(error instanceof Error ? error.message : "Library catalog could not be loaded."); setLoading(false); } });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!publicationId) return;
    let live = true;
    setLoading(true);
    libraryRepository.listEditions(publicationId).then(async editions => {
      const selected = editions[0] ?? null;
      if (!selected) throw new Error("This publication has no readable edition yet.");
      const contents = await libraryRepository.getTableOfContents(selected.id);
      if (!live) return;
      setEdition(selected);
      setToc(contents);
      setExpanded(contents.filter(node => node.kind === "chapter").map(node => node.id));
      setLoading(false);
    }).catch(error => { if (live) { setLoadError(error instanceof Error ? error.message : "This edition could not be loaded."); setLoading(false); } });
    return () => { live = false; };
  }, [publicationId]);

  useEffect(() => {
    if (!edition || !query.trim()) { setSearchHits([]); setSearching(false); return; }
    let live = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      libraryRepository.searchPublication(edition.id, query, 16).then(hits => { if (live) setSearchHits(hits); }).catch(() => { if (live) setSearchHits([]); }).finally(() => { if (live) setSearching(false); });
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [edition, query]);

  useEffect(() => {
    if (!publication) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("book") === publication.id) {
      const requested = params.get("section");
      if (requested && nodes.some(node => node.id === requested)) { if (sectionId !== requested) setSectionId(requested); return; }
    }
    if (readerOpen) return;
    try { const saved = localStorage.getItem(`lycium-library-position-${publication.id}`); if (saved && nodes.some(node => node.id === saved)) setSectionId(saved); } catch { /* Storage can be unavailable. */ }
  }, [nodes, publication, readerOpen, sectionId]);

  useEffect(() => {
    if (!sectionId) { setSectionContent(null); return; }
    let live = true;
    setSectionLoading(true);
    libraryRepository.getSection(sectionId).then(content => { if (live) setSectionContent(content); }).catch(error => { if (live) setLoadError(error instanceof Error ? error.message : "Section content could not be loaded."); }).finally(() => { if (live) setSectionLoading(false); });
    return () => { live = false; };
  }, [sectionId]);

  useEffect(() => {
    if (!readerOpen || !publication) return;
    try { setBookmark(localStorage.getItem(`lycium-library-bookmark-${publication.id}`) === sectionId); } catch { setBookmark(false); }
  }, [readerOpen, sectionId, publication]);

  useEffect(() => {
    if (!focusAnchor || !sectionContent?.blocks?.some(block => block.id === focusAnchor)) return;
    document.getElementById(focusAnchor)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setFocusAnchor("");
  }, [focusAnchor, sectionContent]);

  const openNode = (node: LibraryContentNode, anchor = "") => {
    const target = node.kind === "chapter" ? node.children?.find(child => child.contentPath) ?? node.children?.[0] ?? node : node;
    setSectionId(target.id);
    setFocusAnchor(anchor);
    if (publication) savePosition(publication.id, target.id);
  };
  const closeReader = () => { setSectionId(""); setSectionContent(null); if (publication) savePosition(publication.id, ""); };
  const toggleBookmark = () => {
    if (!publication) return;
    const next = !bookmark;
    setBookmark(next);
    try { if (next) localStorage.setItem(`lycium-library-bookmark-${publication.id}`, sectionId); else localStorage.removeItem(`lycium-library-bookmark-${publication.id}`); } catch { /* Storage is optional. */ }
  };
  const copyCitation = async (passage?: LibrarySearchHit["passage"]) => {
    if (!publication || !edition || !selectedNode) return;
    const page = passage?.sourcePage ? ` PDF p. ${passage.sourcePage}` : "";
    const citation = `${publication.authors.join(", ")}. ${publication.title}: ${publication.subtitle ?? ""}. ${publication.publisher}, ${edition.publishedAt ?? edition.version}. ${selectedNode.title}${page}. ${publication.license.attribution} ${passage?.sourceUrl ?? selectedNode.sourceUrl ?? publication.sourceUrl}`;
    try { await navigator.clipboard.writeText(citation); setCitationCopied(true); window.setTimeout(() => setCitationCopied(false), 1800); } catch { setCitationCopied(false); }
  };

  if (loading) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>Loading Lycium Library</strong><span>Opening locally hosted catalog and edition data…</span></div></main>;
  if (loadError && !publications.length) return <main id="main-content" className="library-catalog"><div className="library-empty" role="alert"><strong>Library data could not be loaded</strong><span>{loadError}</span><button onClick={() => window.location.reload()}>Retry</button></div></main>;
  if (!publication || !edition) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>No books are available yet</strong><span>Lycium has no imported publications in the local catalog.</span></div></main>;

  if (readerOpen) {
    const currentIndex = readingNodes.findIndex(node => node.id === sectionId);
    const previous = readingNodes[currentIndex - 1];
    const next = readingNodes[currentIndex + 1];
    return <main id="main-content" className={`library-reader ${contentsOpen ? "has-toc" : "toc-collapsed"}`}>
      <header className="library-reader-bar">
        <button className="library-back-button" onClick={closeReader}><ArrowLeft size={16}/> Library</button>
        <strong>{publication.title}</strong>
        <div className="library-reader-actions">
          <button aria-label={contentsOpen ? "Hide table of contents" : "Show table of contents"} title={contentsOpen ? "Hide table of contents" : "Show table of contents"} onClick={() => setContentsOpen(value => !value)}>{contentsOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <label className="library-search-small"><Search size={15}/><input aria-label="Search this book" placeholder="Search this book" value={query} onChange={event => setQuery(event.target.value)}/></label>
          <button aria-label="Decrease text size" title="Decrease text size" onClick={() => setFontScale(value => Math.max(.85, value - .1))}><Type size={15}/><span>−</span></button>
          <button aria-label="Increase text size" title="Increase text size" onClick={() => setFontScale(value => Math.min(1.5, value + .1))}><Type size={18}/><span>+</span></button>
          <button aria-label={bookmark ? "Remove bookmark" : "Bookmark this section"} title={bookmark ? "Remove bookmark" : "Bookmark this section"} aria-pressed={bookmark} onClick={toggleBookmark}><Bookmark size={16} fill={bookmark ? "currentColor" : "none"}/></button>
        </div>
      </header>
      <div className="library-reader-body">
        {contentsOpen && <aside className="library-toc" aria-label="Table of contents"><h2>Contents</h2>{toc.map(chapter => <div className="library-toc-group" key={chapter.id}><div className="library-toc-row"><button className="library-toc-expander" aria-label={`${expanded.includes(chapter.id) ? "Collapse" : "Expand"} ${chapter.title}`} onClick={() => setExpanded(items => items.includes(chapter.id) ? items.filter(item => item !== chapter.id) : [...items, chapter.id])}>{expanded.includes(chapter.id) ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}</button><button className={`library-toc-item is-chapter ${chapter.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(chapter)}>{chapter.title}</button></div>{expanded.includes(chapter.id) && chapter.children?.map(child => <div className="library-toc-subgroup" key={child.id}><button className={`library-toc-item is-child ${child.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(child)}><span className="library-toc-dot"/><span>{child.title}</span></button>{child.children?.map(subsection => <button className={`library-toc-item is-grandchild ${subsection.id === sectionId ? "is-active" : ""}`} key={subsection.id} onClick={() => openNode(subsection)}>{subsection.title}</button>)}</div>)}</div>)}</aside>}
        <article className="library-reading-pane" style={{ "--library-reading-scale": fontScale } as React.CSSProperties}>
          <div className="library-reading-kicker">{selectedNode?.kind === "section" ? "SECTION" : selectedNode?.kind?.toUpperCase()} · GENERAL CHEMISTRY</div>
          <h1>{selectedNode?.title}</h1>
          <p className="library-reader-meta">LOUIS: The Louisiana Library Network · {edition.publishedAt} · Stored in Lycium</p>
          <div className="library-local-content-badge"><Check size={15}/> Text and search index are served from Lycium</div>
          {sectionLoading && <p role="status">Loading this section from Lycium…</p>}
          {sectionContent?.blocks?.map(block => <ContentBlock block={block} assets={edition.assets} key={block.id}/>) }
          {!sectionLoading && !sectionContent?.blocks?.length && <p className="library-empty-section">This contents entry has no body text in the imported edition.</p>}
          <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a><p className="library-license-exception">Figure images and other assets with unverified or noncommercial terms are not included in this edition.</p><a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Original source record <ExternalLink size={14}/></a></div>
          <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
        </article>
      </div>
      {query && <div className="library-search-results" role="status"><strong>{searching ? "Searching this locally stored book…" : `${searchHits.length} passage matches`}</strong>{searchHits.map(hit => <button key={hit.passage.id} onClick={() => { openNode(hit.node, hit.passage.stableAnchor); setQuery(""); }}><span>{hit.node.title}{hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}</span><small>{hit.passage.text.slice(0, 220)}{hit.passage.text.length > 220 ? "…" : ""}</small></button>)}{!searching && !searchHits.length && <span>No matching text in this book.</span>}</div>}
    </main>;
  }

  const normalizedQuery = query.trim().toLowerCase();
  const outlineHits = normalizedQuery ? searchHits.map(hit => hit.node).filter((node, index, self) => self.findIndex(item => item.id === node.id) === index).slice(0, 8) : [];
  const metadataMatch = `${publication.title} ${publication.subtitle ?? ""} ${publication.authors.join(" ")} ${publication.publisher} ${publication.subjects.join(" ")} ${(publication.tags ?? []).join(" ")}`.toLowerCase().includes(normalizedQuery);
  const matchesQuery = !normalizedQuery || metadataMatch || searchHits.length > 0;
  const hasSubject = selectedSubject === "All subjects" || publication.subjects.includes(selectedSubject);
  return <main id="main-content" className="library-catalog">
    <div className="library-catalog-inner">
      <header className="library-catalog-heading"><div><span className="library-eyebrow">LYCIUM LIBRARY</span><h1>Library</h1><p>Read trusted, locally stored textbooks and learning resources.</p></div></header>
      <label className="library-search"><Search size={19}/><input type="search" aria-label="Search books, topics, authors, and subjects" placeholder="Search books, topics, authors, and subjects…" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <div className="library-subject-filters" aria-label="Filter by subject">{["All subjects", "Chemistry", "Mathematics", "Physics", "Biology", "Engineering"].map(subject => <button key={subject} aria-pressed={selectedSubject === subject} onClick={() => setSelectedSubject(subject)}>{subject}</button>)}</div>
      <section aria-labelledby="library-results-heading"><div className="library-section-heading"><h2 id="library-results-heading">{selectedSubject === "All subjects" ? "Open textbooks" : `${selectedSubject} textbooks`}</h2><span>{matchesQuery && hasSubject ? `${publications.filter(item => selectedSubject === "All subjects" || item.subjects.includes(selectedSubject)).length} verified title` : "No titles yet"}</span></div>
        {matchesQuery && hasSubject ? <><article className="library-book-card">
          <button className="library-book-open" onClick={() => openNode(toc[0]!)} aria-label={`Open ${publication.title}`}>
            <div className="library-book-cover"><span>LOUIS · {edition.publishedAt}</span><strong>GENERAL<br/>CHEMISTRY</strong><div className="library-cover-orbit"><i/><i/><i/></div><small>FOR SCIENCE MAJORS</small></div>
            <div className="library-book-info"><strong>{publication.title}</strong><span>{publication.subtitle}</span><span>{publication.publisher} · {edition.publishedAt}</span><span className="library-book-license">CC BY 4.0 · embedded assets reviewed separately</span></div>
          </button>
          <div className="library-book-actions"><button className="library-open-button" onClick={() => openNode(toc.find(node => node.kind === "chapter") ?? toc[0]!)}>Read locally in Lycium <ArrowRight size={15}/></button><span>{edition.importReport.passageCount.toLocaleString()} searchable passages · {edition.importReport.sourcePageCount} source pages</span></div>
        </article>{outlineHits.length > 0 && <div className="library-topic-hits"><h3>{searching ? "Searching full text…" : "Matching passages"}</h3>{outlineHits.map(hit => { const passage = searchHits.find(item => item.node.id === hit.id)?.passage; return <button key={hit.id} onClick={() => openNode(hit, passage?.stableAnchor)}><span>{hit.title}{passage?.sourcePage ? ` · PDF p. ${passage.sourcePage}` : ""}</span><ArrowRight size={14}/></button>; })}</div>}</> : <div className="library-empty"><BookOpen size={24}/><strong>No matching books</strong><span>Try a different search or subject.</span></div>}
      </section>
      <footer className="library-catalog-footer"><span>{edition.importReport.textPageCount} pages extracted into local sections. Figure assets with unverified licenses are omitted.</span><a href={publication.sourceUrl} target="_blank" rel="noreferrer">Source and provenance <ExternalLink size={13}/></a></footer>
    </div>
    {normalizedQuery && <div className="library-search-results" role="status"><strong>{searching ? "Searching locally stored passages…" : `${searchHits.length} full-text matches`}</strong>{searchHits.map(hit => <button key={hit.passage.id} onClick={() => { openNode(hit.node, hit.passage.stableAnchor); setQuery(""); }}><span>{hit.node.title}{hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}</span><small>{hit.passage.text.slice(0, 220)}{hit.passage.text.length > 220 ? "…" : ""}</small></button>)}</div>}
  </main>;
}
