"use client";

import { ArrowLeft,ArrowRight,Bookmark,BookOpen,Check,ExternalLink,Link2,Maximize2,Minimize2,PanelLeftClose,PanelLeftOpen,Search,SlidersHorizontal,Type,Volume2 } from "lucide-react";
import LibraryPdfViewer from "./LibraryPdfViewer";
import { libraryAssetUrl } from "./libraryRepository";
import { browserPathForRoute } from "../../utils/courseRouting";
import "./library.css";
import { ContentBlock,SearchSnippet } from "./LibraryWorkspaceContent";
import { BookCardSkeleton, Skeleton, SkeletonImage, SkeletonText } from "../Loading/Skeletons";
import { columnWidthMaxCh } from "./libraryPreferences";
import { LibraryBookmarksPanel } from "./LibraryBookmarksPanel";
import { LibraryCatalogView } from "./LibraryCatalogView";
import { LibraryPublicationDetail } from "./LibraryPublicationDetail";
import { removeFromReadingHistory, toggleFavoritePublication } from "./libraryPersonalStore";
import { LibraryReaderSidebar } from "./LibraryReaderSidebar";
import { LibraryAudioPlayer } from "./LibraryAudioPlayer";
import { LibraryAnnotationsPanel } from "./LibraryAnnotationsPanel";
import { addEditionAnnotation, removeEditionAnnotation, updateEditionAnnotationNote } from "./libraryAnnotations";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { savePosition, useLibraryWorkspace, type LibraryEmbedConfig } from "./useLibraryWorkspace";

export type { LibraryEmbedConfig } from "./useLibraryWorkspace";
export default function LibraryWorkspace({ embedConfig, onProgress, onComplete }: { embedConfig?: LibraryEmbedConfig; onProgress?: (state: unknown) => void; onComplete?: (result?: unknown) => void } = {}) {
  const {
    publication, edition, sectionId, publicationId, catalogEditions, loading, loadError, readerOpen,
    boundedReadingNodes, contentsOpen, isFullscreen, closeReader, setReadingMode, setContentsOpen,
    readerSearchInputRef, query, setQuery, readingMode, updateReadingPrefs, readingPrefs, prefsOpen,
    setPrefsOpen, setBookmarksOpen, bookmark, toggleBookmark, bookmarksOpen, bookmarks, linkCopied,
    copyShareLink, audioOpen, setAudioOpen, toggleFullscreen, sectionContent, selectedNode,
    navigateBookmark, handleRenameBookmark, handleRemoveBookmark, sectionLoading,
    sidebarTab, setSidebarTab, toc, continuousSectionExcerpt, expanded, setExpanded, openNode,
    pdfPageNumber, handlePdfPageChange, searchHits, searching, openSearchHit, annotations,
    setAnnotations, setSectionId, setPdfPageNumber, readingPaneRef, updateActiveExcerptSection,
    sectionContents, openSourcePage, copyCitation, citationCopied, searchError, searchHasMore,
    loadMoreSearch, publications, readingHistory, favoriteIds, setFavoriteIds, setReadingHistory,
    selectedSubject, setSelectedSubject, searchResultMode, setSearchResultMode, setSearchAttempt,
    openPublication, openSourcePassage, setPublicationId, setEdition, setToc, deepLinkAppliedRef,
  } = useLibraryWorkspace({ embedConfig, onProgress, onComplete });

  if (loading) return <main id="main-content" className="library-catalog" aria-busy="true"><div className="library-catalog-inner"><header className="library-catalog-heading"><div><Skeleton height="2rem" width="14rem"/><Skeleton className="library-heading-description-skeleton" height=".9rem" width="24rem"/></div></header><Skeleton className="library-search" height="3.25rem"/><div className="library-subject-skeletons"><Skeleton height="2rem" width="6rem"/><Skeleton height="2rem" width="7rem"/><Skeleton height="2rem" width="5rem"/></div><div className="library-section-heading"><Skeleton height="1.3rem" width="15rem"/></div><div className="library-book-grid" aria-label="Loading books">{Array.from({length:4},(_,index)=><BookCardSkeleton key={index}/>)}</div><span className="sr-only" role="status">Loading library</span></div></main>;
  if (loadError) return <main id="main-content" className="library-catalog"><div className="library-catalog-inner"><header className="library-catalog-heading"><div><span className="library-eyebrow">LYCIUM LIBRARY</span><h1>Library</h1><p>Discover open textbooks and academic resources. Read in Lycium or at the source.</p></div></header><div className="library-empty" role="alert"><BookOpen size={24}/><strong>Library data could not be loaded</strong><span>{loadError}</span><button onClick={() => window.location.reload()}>Retry</button></div></div></main>;
  if (publicationId && !catalogEditions[publicationId]) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>Loading publication</strong><span>Opening the selected edition…</span></div></main>;
  if (!publication || !edition) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>No books are available yet</strong><span>Lycium has no imported publications in the local catalog.</span></div></main>;

  const detailPublicationId = new URLSearchParams(window.location.search).get("publication");
  const isPublicationDetail = detailPublicationId === publication.id && !new URLSearchParams(window.location.search).has("book");
  if (isPublicationDetail) return <LibraryPublicationDetail
    publication={publication}
    editions={catalogEditions[publication.id] ?? []}
    isFavorite={favoriteIds.includes(publication.id)}
    hasReadingProgress={readingHistory.some(item => item.publication.id === publication.id)}
    onToggleFavorite={id => setFavoriteIds(toggleFavoritePublication(id))}
    onRead={openPublication}
  />;

  if (readerOpen) {
    const currentIndex = boundedReadingNodes.findIndex(node => node.id === sectionId);
    const previous = boundedReadingNodes[currentIndex - 1];
    const next = boundedReadingNodes[currentIndex + 1];
    return <main id="main-content" className={`library-reader ${contentsOpen ? "has-toc" : "toc-collapsed"} ${isFullscreen ? "is-fullscreen" : ""}`}>
      <header className="library-reader-bar">
        <button className="library-back-button" onClick={closeReader}><ArrowLeft size={16}/> Library</button>
        <strong>{publication.title}</strong>
        {embedConfig && <a className="library-open-full" href={`${browserPathForRoute("/library")}?book=${encodeURIComponent(publication.id)}${edition ? `&edition=${encodeURIComponent(edition.id)}` : ""}`} target="_blank" rel="noreferrer">Open full publication <ExternalLink size={13}/></a>}
        {edition.originalDocumentPath && hasNormalizedContent(edition) && <div className="library-reader-mode" role="group" aria-label="Reading mode"><button aria-pressed={readingMode === "normalized"} onClick={() => setReadingMode("normalized")}>Text</button><button aria-pressed={readingMode === "original"} onClick={() => setReadingMode("original")}>Original PDF</button></div>}
        <div className="library-reader-actions">
          <button aria-label={contentsOpen ? "Hide table of contents" : "Show table of contents"} title={contentsOpen ? "Hide table of contents" : "Show table of contents"} onClick={() => setContentsOpen(value => !value)}>{contentsOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <label className="library-search-small"><Search size={15}/><input ref={readerSearchInputRef} aria-label="Search this book" placeholder="Search this book (/)" value={query} onChange={event => setQuery(event.target.value)}/></label>
          {readingMode === "normalized" && <>
            <button aria-label="Decrease text size" title="Decrease text size (-)" onClick={() => updateReadingPrefs({ fontScale: Math.max(.85, Number((readingPrefs.fontScale - .1).toFixed(2))) })}><Type size={15}/><span>−</span></button>
            <button aria-label="Increase text size" title="Increase text size (+)" onClick={() => updateReadingPrefs({ fontScale: Math.min(1.5, Number((readingPrefs.fontScale + .1).toFixed(2))) })}><Type size={18}/><span>+</span></button>
            <button aria-label="Reading preferences" title="Reading preferences" aria-expanded={prefsOpen} onClick={() => { setPrefsOpen(v => !v); setBookmarksOpen(false); }}><SlidersHorizontal size={15}/></button>
          </>}
          <button aria-label={bookmark ? "Remove bookmark" : "Bookmark this location"} title={bookmark ? "Remove bookmark" : "Bookmark this location"} aria-pressed={bookmark} onClick={toggleBookmark}><Bookmark size={16} fill={bookmark ? "currentColor" : "none"}/></button>
          <button aria-label="Manage bookmarks" title="Manage bookmarks" aria-expanded={bookmarksOpen} onClick={() => { setBookmarksOpen(v => !v); setPrefsOpen(false); }}><span>{bookmarks.length}</span></button>
          <button aria-label={linkCopied ? "Link copied" : "Copy direct link"} title={linkCopied ? "Link copied" : "Copy direct link"} onClick={() => void copyShareLink()}>{linkCopied ? <Check size={15}/> : <Link2 size={15}/>}</button>
          <button aria-label="Read aloud" title="Read aloud" aria-pressed={audioOpen} onClick={() => setAudioOpen(v => !v)}><Volume2 size={15}/></button>
          <button aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen reading"} title={isFullscreen ? "Exit fullscreen (f)" : "Fullscreen reading (f)"} aria-pressed={isFullscreen} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}</button>
        </div>
      </header>
      {audioOpen && <LibraryAudioPlayer section={sectionContent ?? selectedNode} onClose={() => setAudioOpen(false)} />}
      {bookmarksOpen && (
        <LibraryBookmarksPanel
          bookmarks={bookmarks}
          onNavigate={(bm) => { navigateBookmark(bm); setBookmarksOpen(false); }}
          onRename={handleRenameBookmark}
          onRemove={handleRemoveBookmark}
          onClose={() => setBookmarksOpen(false)}
        />
      )}
      {prefsOpen && readingMode === "normalized" && (
        <div className="library-prefs-popover" role="region" aria-label="Reading preferences">
          <div className="library-pref-row">
            <span>Line spacing</span>
            <div className="library-pref-options">
              {([1.45, 1.65, 1.85] as const).map(lh => (
                <button key={lh} type="button" aria-pressed={readingPrefs.lineHeight === lh} onClick={() => updateReadingPrefs({ lineHeight: lh })}>{lh === 1.45 ? "Compact" : lh === 1.65 ? "Default" : "Relaxed"}</button>
              ))}
            </div>
          </div>
          <div className="library-pref-row">
            <span>Column width</span>
            <div className="library-pref-options">
              {(["narrow", "medium", "wide"] as const).map(cw => (
                <button key={cw} type="button" aria-pressed={readingPrefs.columnWidth === cw} onClick={() => updateReadingPrefs({ columnWidth: cw })}>{cw[0]!.toUpperCase() + cw.slice(1)}</button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="library-reader-body" aria-busy={sectionLoading}>
        {contentsOpen && (
          <LibraryReaderSidebar
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            toc={toc}
            boundedReadingNodes={boundedReadingNodes}
            continuousSectionExcerpt={continuousSectionExcerpt}
            expanded={expanded}
            onToggleExpand={(chapterId) => setExpanded(items => items.includes(chapterId) ? items.filter(item => item !== chapterId) : [...items, chapterId])}
            sectionId={sectionId}
            onOpenNode={openNode}
            hasOriginalPdf={Boolean(edition.originalDocumentPath)}
            totalPages={edition.importReport.sourcePageCount ?? 1}
            currentPage={pdfPageNumber}
            onSelectPage={handlePdfPageChange}
            bookmarks={bookmarks}
            onNavigateBookmark={navigateBookmark}
            onRenameBookmark={handleRenameBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            query={query}
            searchHits={searchHits}
            searching={searching}
            onOpenSearchHit={openSearchHit}
            notesSlot={
              <LibraryAnnotationsPanel
                annotations={annotations}
                currentSectionId={sectionId}
                currentPageNumber={readingMode === "original" ? pdfPageNumber : selectedNode?.sourcePage}
                publicationTitle={publication.title}
                onAdd={(input) => setAnnotations(addEditionAnnotation(publication.id, edition.id, input))}
                onUpdateNote={(id, note) => setAnnotations(updateEditionAnnotationNote(publication.id, edition.id, id, note))}
                onRemove={(id) => setAnnotations(removeEditionAnnotation(publication.id, edition.id, id))}
                onNavigate={(ann) => {
                  setSectionId(ann.sectionId);
                  if (ann.pageNumber && edition.originalDocumentPath) {
                    setReadingMode("original");
                    setPdfPageNumber(ann.pageNumber);
                  }
                }}
              />
            }
          />
        )}
        {sectionLoading && sectionId !== "__original_pdf__" ? <article className="library-reading-pane library-reading-skeleton" aria-label="Loading reading section"><Skeleton height=".8rem" width="22%"/><Skeleton height="2rem" width="70%"/><SkeletonText lines={7}/><SkeletonImage ratio="16 / 8"/><span className="sr-only" role="status">Loading section</span></article> : readingMode === "original" && resolveEditionDocumentSource(edition)?.kind === "federated" ? <article className="library-reading-pane library-federated-document"><div className="library-content-column"><div className="library-reading-kicker">EXTERNAL DOCUMENT · {publication.subjects.join(" / ")}</div><h1>{publication.title}</h1><p className="library-reader-meta">This edition is hosted by {resolveEditionDocumentSource(edition)?.provider}. The provider does not permit embedded reading, so the document opens directly at its source.</p><a className="library-source-page-link" href={resolveEditionDocumentSource(edition)!.url} target="_blank" rel="noreferrer">Open PDF at source <ExternalLink size={15}/></a><div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a><p><a href={edition.sourceUrl} target="_blank" rel="noreferrer">Open the publisher record <ExternalLink size={14}/></a></p></div></div></article> : readingMode === "original" && resolveEditionDocumentSource(edition) ? <LibraryPdfViewer key={edition.id} source={resolveEditionDocumentSource(edition)!.url} pageNumber={pdfPageNumber} onPageChange={handlePdfPageChange} startPage={embedConfig?.mode === "excerpt" ? embedConfig.startPdfPage : undefined} endPage={embedConfig?.mode === "excerpt" ? embedConfig.endPdfPage : undefined} preferenceKey={`lycium-library-pdf-view:v1:${publication.id}:${edition.id}`} label={publication.title} disableRange={resolveEditionDocumentSource(edition)?.disableRange}/> : continuousSectionExcerpt ? <article ref={readingPaneRef} className="library-reading-pane library-assigned-excerpt" onScroll={updateActiveExcerptSection} style={{ "--library-reading-scale": readingPrefs.fontScale, "--library-reading-line-height": readingPrefs.lineHeight, "--library-reading-max-width": columnWidthMaxCh(readingPrefs.columnWidth) } as React.CSSProperties}>
          <div className="library-content-column">
            {boundedReadingNodes.map(node => {
              const content = sectionContents[node.id];
              return <section className="library-assigned-section" data-library-section-id={node.id} key={node.id}>
                <div className="library-reading-kicker">{node.kind === "section" ? "SECTION" : node.kind?.toUpperCase()} · {publication.subjects.join(" / ")}</div>
                <h1>{node.title}</h1>
                <p className="library-reader-meta">{publication.publisher} · {edition.publishedAt ?? edition.version}</p>
                {!content && sectionLoading && <p role="status">Loading this section from Lycium…</p>}
                {content?.blocks?.map(block => <div className="library-content-block" key={block.id}><ContentBlock block={block} assets={edition.assets}/>{edition.originalDocumentPath && block.sourcePage && <button className="library-source-page-link" onClick={() => openSourcePage(block.sourcePage!)}>View original PDF · page {block.sourcePage}</button>}</div>)}
                {content && !content.blocks?.length && <p className="library-empty-section">This contents entry has no body text in the imported edition.</p>}
              </section>;
            })}
            <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a>{edition.originalDocumentPath && <p><a href={libraryAssetUrl(edition.originalDocumentPath)} target="_blank" rel="noreferrer">View original PDF stored by Lycium <ExternalLink size={14}/></a></p>}<a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Original source record <ExternalLink size={14}/></a></div>
            <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
          </div></article> : <article ref={readingPaneRef} className="library-reading-pane" style={{ "--library-reading-scale": readingPrefs.fontScale, "--library-reading-line-height": readingPrefs.lineHeight, "--library-reading-max-width": columnWidthMaxCh(readingPrefs.columnWidth) } as React.CSSProperties}>
          <div className="library-content-column">
            <div className="library-reading-kicker">{selectedNode?.kind === "section" ? "SECTION" : selectedNode?.kind?.toUpperCase()} · {publication.subjects.join(" / ")}</div>
            <h1>{selectedNode?.title}</h1>
            <p className="library-reader-meta">{publication.publisher} · {edition.publishedAt ?? edition.version}</p>
            {sectionLoading && <p role="status">Loading this section from Lycium…</p>}
            {sectionContent?.blocks?.map(block => <div className="library-content-block" key={block.id}><ContentBlock block={block} assets={edition.assets}/>{edition.originalDocumentPath && block.sourcePage && <button className="library-source-page-link" onClick={() => openSourcePage(block.sourcePage!)}>View original PDF · page {block.sourcePage}</button>}</div>)}
            {!sectionLoading && !sectionContent?.blocks?.length && <p className="library-empty-section">This contents entry has no body text in the imported edition.</p>}
            <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a>{edition.originalDocumentPath && <p><a href={libraryAssetUrl(edition.originalDocumentPath)} target="_blank" rel="noreferrer">View original PDF stored by Lycium <ExternalLink size={14}/></a></p>}<p className="library-license-exception">Figure images and other assets with unverified or noncommercial terms are not included in this edition.</p><a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Original source record <ExternalLink size={14}/></a></div>
            <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
          </div>
        </article>}
      </div>
      {query && <div className="library-search-results" role="status"><strong>{searching ? "Searching this locally stored book…" : `${searchHits.length} passage matches`}</strong>{searchError && <span className="library-search-error">{searchError}</span>}{searchHits.map(hit => <div className="library-search-result" key={hit.passage.id}><button onClick={() => { openNode(hit.node, hit.passage.stableAnchor); setQuery(""); }}><span>{hit.node.title}{hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}</span><small><SearchSnippet hit={hit}/></small></button>{edition.originalDocumentPath && hit.passage.sourcePage && <button className="library-search-pdf-link" onClick={() => { openSourcePage(hit.passage.sourcePage!); setQuery(""); }}>PDF p. {hit.passage.sourcePage}</button>}</div>)}{!searching && !searchError && !searchHits.length && <span>No matching text in this book.</span>}{searchHasMore && <button onClick={loadMoreSearch} disabled={searching}>{searching ? "Loading…" : "Show more results"}</button>}</div>}
    </main>;
  }

  return (
    <LibraryCatalogView
      publications={publications}
      catalogEditions={catalogEditions}
      readingHistory={readingHistory}
      favoriteIds={favoriteIds}
      onToggleFavorite={(pubId) => setFavoriteIds(toggleFavoritePublication(pubId))}
      onRemoveHistory={(pubId, edId) => {
        removeFromReadingHistory(pubId, edId);
        setReadingHistory(current => current.filter(item => !(item.publication.id === pubId && item.edition.id === edId)));
      }}
      query={query}
      onQueryChange={setQuery}
      selectedSubject={selectedSubject}
      onSelectSubject={setSelectedSubject}
      searchHits={searchHits}
      searching={searching}
      searchError={searchError}
      searchHasMore={searchHasMore}
      searchResultMode={searchResultMode}
      onSearchResultModeChange={setSearchResultMode}
      onRetrySearch={() => setSearchAttempt(value => value + 1)}
      onLoadMoreSearch={loadMoreSearch}
      onOpenPublication={openPublication}
      onOpenSearchHit={openSearchHit}
      onOpenSourcePassage={openSourcePassage}
      onOpenBookmark={(book, bookEdition, bm) => {
        setPublicationId(book.id);
        setEdition(bookEdition);
        setToc(bookEdition.content ?? []);
        setExpanded((bookEdition.content ?? []).filter(n => n.kind === "chapter").map(n => n.id));
        deepLinkAppliedRef.current = true;
        setSectionId(bm.sectionId);
        if (bm.mode === "original" && bookEdition.originalDocumentPath) {
          setReadingMode("original");
          setPdfPageNumber(bm.pageNumber ?? 1);
        } else {
          setReadingMode("normalized");
        }
        savePosition(book.id, bm.sectionId, bookEdition.id);
      }}
    />
  );
}
