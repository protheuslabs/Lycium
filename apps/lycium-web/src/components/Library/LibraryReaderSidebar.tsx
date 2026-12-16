"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronDown, ChevronRight, FileText, Highlighter, List, Search } from "lucide-react";
import type { LibraryContentNode } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import type { LibraryBookmark } from "./libraryBookmarks";
import { LibraryBookmarksPanel } from "./LibraryBookmarksPanel";
import { SearchSnippet } from "./LibraryWorkspaceContent";
import { renderPdfThumbnail, subscribePdfThumbnailSource } from "./libraryPdfThumbnails";
import "./libraryPdfThumbnails.css";
import type { PdfOutlineEntry } from "./libraryPdfOutline";

function PdfOutlineItems({ entries, currentPage, onSelect }: { entries: PdfOutlineEntry[]; currentPage: number; onSelect: (page: number) => void }) {
  return <>{entries.map((entry, index) => <div className="library-toc-group" key={`${entry.page}:${index}`}>
    {entry.children.length ? <details>
      <summary>{entry.title}</summary>
      <button className={`library-toc-item ${currentPage === entry.page ? "is-active" : ""}`} onClick={() => onSelect(entry.page)}>Go to page {entry.page}</button>
      <div className="library-toc-subgroup"><PdfOutlineItems entries={entry.children} currentPage={currentPage} onSelect={onSelect}/></div>
    </details> : <button className={`library-toc-item ${currentPage === entry.page ? "is-active" : ""}`} onClick={() => onSelect(entry.page)}>{entry.title}</button>}
  </div>)}</>;
}

export type ReaderSidebarTab = "contents" | "thumbnails" | "bookmarks" | "search" | "notes";

function LazyPdfThumbnail({
  pageNumber,
  active,
  onSelect,
  source,
}: {
  pageNumber: number;
  active: boolean;
  onSelect: (page: number) => void;
  source: string;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [thumbnail, setThumbnail] = useState("");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !source) return;
    let live = true;
    const load = () => void renderPdfThumbnail(source, pageNumber).then(image => {
      if (live && image) setThumbnail(image);
    });
    load();
    const unsubscribe = subscribePdfThumbnailSource(source, load);
    return () => { live = false; unsubscribe(); };
  }, [pageNumber, source, visible]);

  return (
    <button
      ref={ref}
      type="button"
      className={`library-thumb-item ${active ? "is-active" : ""}`}
      aria-label={`Go to PDF page ${pageNumber}`}
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(pageNumber)}
    >
      <div className="library-thumb-preview">{thumbnail ? <img src={thumbnail} alt="" loading="lazy"/> : <span>{visible ? `p. ${pageNumber}` : "…"}</span>}</div>
      <small>{pageNumber}</small>
    </button>
  );
}

export function LibraryReaderSidebar({
  activeTab,
  onTabChange,
  toc,
  boundedReadingNodes,
  continuousSectionExcerpt,
  expanded,
  onToggleExpand,
  sectionId,
  onOpenNode,
  hasOriginalPdf,
  totalPages,
  currentPage,
  onSelectPage,
  originalPdfSource,
  bookmarks,
  onNavigateBookmark,
  onRenameBookmark,
  onRemoveBookmark,
  query,
  searchHits,
  searching,
  onOpenSearchHit,
  notesSlot,
  pdfOutline,
}: {
  activeTab: ReaderSidebarTab;
  onTabChange: (tab: ReaderSidebarTab) => void;
  toc: LibraryContentNode[];
  boundedReadingNodes: LibraryContentNode[];
  continuousSectionExcerpt: boolean;
  expanded: string[];
  onToggleExpand: (chapterId: string) => void;
  sectionId: string;
  onOpenNode: (node: LibraryContentNode) => void;
  hasOriginalPdf: boolean;
  totalPages: number;
  currentPage: number;
  onSelectPage: (page: number) => void;
  originalPdfSource?: string;
  bookmarks: LibraryBookmark[];
  onNavigateBookmark: (bm: LibraryBookmark) => void;
  onRenameBookmark: (id: string, title: string) => void;
  onRemoveBookmark: (id: string) => void;
  query: string;
  searchHits: LibrarySearchHit[];
  searching: boolean;
  onOpenSearchHit: (hit: LibrarySearchHit) => void;
  notesSlot?: React.ReactNode;
  pdfOutline: PdfOutlineEntry[];
}) {
  const [matchIndex, setMatchIndex] = useState(0);

  const jumpMatch = (delta: number) => {
    if (!searchHits.length) return;
    const next = (matchIndex + delta + searchHits.length) % searchHits.length;
    setMatchIndex(next);
    onOpenSearchHit(searchHits[next]!);
  };

  return (
    <aside className="library-toc library-unified-sidebar" aria-label="Reader navigation">
      <div className="library-sidebar-tabs" role="tablist" aria-label="Sidebar panels">
        <button type="button" role="tab" aria-selected={activeTab === "contents"} title="Contents" onClick={() => onTabChange("contents")}>
          <List size={15} />
        </button>
        {hasOriginalPdf && (
          <button type="button" role="tab" aria-selected={activeTab === "thumbnails"} title="Page thumbnails" onClick={() => onTabChange("thumbnails")}>
            <FileText size={15} />
          </button>
        )}
        <button type="button" role="tab" aria-selected={activeTab === "bookmarks"} title="Bookmarks" onClick={() => onTabChange("bookmarks")}>
          <Bookmark size={15} />
        </button>
        <button type="button" role="tab" aria-selected={activeTab === "search"} title="Search results" onClick={() => onTabChange("search")}>
          <Search size={15} />
        </button>
        <button type="button" role="tab" aria-selected={activeTab === "notes"} title="Highlights & notes" onClick={() => onTabChange("notes")}>
          <Highlighter size={15} />
        </button>
      </div>

      {activeTab === "contents" && (
        <div className="library-sidebar-pane">
          <h2>Contents</h2>
          {hasOriginalPdf && pdfOutline.length > 0
            ? <PdfOutlineItems entries={pdfOutline} currentPage={currentPage} onSelect={onSelectPage}/>
            : continuousSectionExcerpt
            ? boundedReadingNodes.map((node) => (
                <button className={`library-toc-item is-child ${node.id === sectionId ? "is-active" : ""}`} key={node.id} onClick={() => onOpenNode(node)}>
                  {node.title}
                </button>
              ))
            : toc.map((chapter) => (
                <div className="library-toc-group" key={chapter.id}>
                  <div className="library-toc-row">
                    <button
                      className="library-toc-expander"
                      aria-label={`${expanded.includes(chapter.id) ? "Collapse" : "Expand"} ${chapter.title}`}
                      onClick={() => onToggleExpand(chapter.id)}
                    >
                      {expanded.includes(chapter.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <button className={`library-toc-item is-chapter ${chapter.id === sectionId ? "is-active" : ""}`} onClick={() => onOpenNode(chapter)}>
                      {chapter.title}
                    </button>
                  </div>
                  {expanded.includes(chapter.id) &&
                    chapter.children?.map((child) => (
                      <div className="library-toc-subgroup" key={child.id}>
                        <button className={`library-toc-item is-child ${child.id === sectionId ? "is-active" : ""}`} onClick={() => onOpenNode(child)}>
                          <span className="library-toc-dot" />
                          <span>{child.title}</span>
                        </button>
                        {child.children?.map((subsection) => (
                          <button className={`library-toc-item is-grandchild ${subsection.id === sectionId ? "is-active" : ""}`} key={subsection.id} onClick={() => onOpenNode(subsection)}>
                            {subsection.title}
                          </button>
                        ))}
                      </div>
                    ))}
                </div>
              ))}
        </div>
      )}

      {activeTab === "thumbnails" && hasOriginalPdf && (
        <div className="library-sidebar-pane">
          <h2>Pages ({totalPages})</h2>
          <div className="library-thumb-grid">
            {Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1).map((page) => (
              <LazyPdfThumbnail key={page} pageNumber={page} active={page === currentPage} onSelect={onSelectPage} source={originalPdfSource ?? ""} />
            ))}
          </div>
        </div>
      )}

      {activeTab === "bookmarks" && (
        <div className="library-sidebar-pane">
          <LibraryBookmarksPanel
            bookmarks={bookmarks}
            onNavigate={onNavigateBookmark}
            onRename={onRenameBookmark}
            onRemove={onRemoveBookmark}
          />
        </div>
      )}

      {activeTab === "search" && (
        <div className="library-sidebar-pane">
          <div className="library-sidebar-search-header">
            <h2>Search ({searchHits.length})</h2>
            {searchHits.length > 1 && (
              <div className="library-search-nav-btns">
                <button type="button" onClick={() => jumpMatch(-1)} aria-label="Previous match">Prev</button>
                <button type="button" onClick={() => jumpMatch(1)} aria-label="Next match">Next</button>
              </div>
            )}
          </div>
          {!query.trim() ? (
            <p className="library-panel-empty">Type in “Search this book” above to find passages.</p>
          ) : searching ? (
            <p className="library-panel-empty" role="status">Searching…</p>
          ) : searchHits.length === 0 ? (
            <p className="library-panel-empty">No matches found in this book.</p>
          ) : (
            <div className="library-sidebar-search-list">
              {searchHits.map((hit, idx) => (
                <button
                  key={hit.passage.id}
                  type="button"
                  className={`library-sidebar-search-hit ${idx === matchIndex ? "is-active" : ""}`}
                  onClick={() => {
                    setMatchIndex(idx);
                    onOpenSearchHit(hit);
                  }}
                >
                  <strong>{hit.node.title}{hit.passage.sourcePage ? ` · p. ${hit.passage.sourcePage}` : ""}</strong>
                  <small><SearchSnippet hit={hit} /></small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "notes" && (
        <div className="library-sidebar-pane">
          {notesSlot ?? <p className="library-panel-empty">Highlights and notes will appear here.</p>}
        </div>
      )}
    </aside>
  );
}
