"use client";

import { useEffect, useRef, useState } from "react";
import type Book from "epubjs/types/book";
import type { Location } from "epubjs/types/rendition";
import { searchEpub, type EpubSearchHit } from "./libraryEpubSearch";
import type { LibraryAnnotation } from "./libraryAnnotations";
import type Contents from "epubjs/types/contents";
import "./libraryEpub.css";

export default function LibraryEpubReader({ source, editionId, annotations = [], annotationFocus, onHighlight, onPageText, narratedSentence = "", targetCfi, onLocation }: { source: string; editionId: string; annotations?: LibraryAnnotation[]; annotationFocus?: { id: string; request: number } | null; onHighlight?: (cfi: string, quote: string) => void; onPageText?: (text: string) => void; narratedSentence?: string; targetCfi?: string; onLocation?: (cfi: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const book = useRef<Book | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [bounds, setBounds] = useState({ start: true, end: false });
  const [chapters, setChapters] = useState<{ label: string; href: string }[]>([]);
  const [size, setSize] = useState(100);
  const [paper, setPaper] = useState<"original" | "light" | "dark">("original");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium-library-epub-preferences:v1") ?? "null") as { size?: number; paper?: string } | null;
      if (saved && [80, 90, 100, 110, 120, 140, 160].includes(saved.size ?? 0)) setSize(saved.size!);
      if (saved?.paper === "original" || saved?.paper === "light" || saved?.paper === "dark") setPaper(saved.paper);
    } catch { /* Preferences are optional. */ }
    setPreferencesLoaded(true);
  }, []);
  useEffect(() => {
    if (!preferencesLoaded) return;
    try { localStorage.setItem("lycium-library-epub-preferences:v1", JSON.stringify({ size, paper })); } catch { /* Preferences are optional. */ }
    if (ready) book.current?.rendition.themes.fontSize(`${size}%`);
  }, [size, paper, ready, preferencesLoaded]);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<EpubSearchHit[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "searching" | "done" | "error">("idle");
  const searchController = useRef<AbortController | null>(null);
  const textCallback = useRef(onPageText);
  const locationCallback = useRef(onLocation);
  locationCallback.current = onLocation;
  const targetRef = useRef(targetCfi);
  targetRef.current = targetCfi;
  const activeContents = useRef<Contents | null>(null);
  const [contentRevision, setContentRevision] = useState(0);
  textCallback.current = onPageText;
  const [selection, setSelection] = useState<{ cfi: string; quote: string } | null>(null);
  useEffect(() => {
    let live = true;
    let opened: Book | undefined;
    setReady(false); setError(""); setChapters([]);
    const key = `lycium-library-epub-position:v1:${editionId}`;
    void (async () => {
      const { default: epub } = await import("epubjs");
      if (!live || !host.current) return;
      opened = epub(source);
      book.current = opened;
      const rendition = opened.renderTo(host.current, { width: "100%", height: "100%", spread: "none", allowScriptedContent: false });
      rendition.on("relocated", (location: Location) => {
        if (!live) return;
        setBounds({ start: location.atStart, end: location.atEnd });
        locationCallback.current?.(location.start.cfi);
        try { localStorage.setItem(key, location.start.cfi); } catch { /* Storage optional. */ }
      });
      rendition.on("selected", (cfi: string, contents: Contents) => {
        const quote = contents.window.getSelection()?.toString().trim();
        if (live && quote) setSelection({ cfi, quote });
      });
      rendition.on("rendered", (_section: unknown, view: { contents?: Contents }) => {
        if (!live || !view.contents) return;
        activeContents.current = view.contents;
        setContentRevision(value => value + 1);
        const body = view.contents.document.body;
        const selection = view.contents.window.getSelection()?.toString().trim();
        textCallback.current?.(selection || body?.innerText?.trim() || "");
        view.contents.document.addEventListener("selectionchange", () => {
          if (live) textCallback.current?.(view.contents?.window.getSelection()?.toString().trim() || body?.innerText?.trim() || "");
        });
      });
      let saved: string | null = null;
      try { saved = localStorage.getItem(key); } catch { /* Storage optional. */ }
      await rendition.display(targetRef.current || saved || undefined);
      if (!live) return;
      setReady(true);
      const navigation = await opened.loaded.navigation;
      if (live) setChapters(navigation.toc.map(item => ({ label: item.label, href: item.href })));
    })().catch(() => { if (live) setError("This EPUB could not be opened. Check the document source and try again."); });
    return () => { live = false; searchController.current?.abort(); activeContents.current = null; book.current = null; opened?.destroy(); };
  }, [source, editionId]);
  useEffect(() => {
    if (ready && targetCfi) void book.current?.rendition.display(targetCfi).catch(() => setError("Unable to open this EPUB location."));
  }, [targetCfi, ready]);
  useEffect(() => {
    const contents = activeContents.current;
    if (!contents) return;
    const view = contents.window as Window & { Highlight?: new (...ranges: Range[]) => unknown; CSS?: { highlights?: Map<string, unknown> } };
    const registry = view.CSS?.highlights;
    if (!registry || !view.Highlight) return;
    registry.delete("library-narration");
    if (!narratedSentence.trim()) return;
    const walker = contents.document.createTreeWalker(contents.document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const offset = (node.textContent ?? "").toLocaleLowerCase().indexOf(narratedSentence.toLocaleLowerCase());
      if (offset < 0) continue;
      const range = contents.document.createRange();
      range.setStart(node, offset); range.setEnd(node, offset + narratedSentence.length);
      const style = contents.document.createElement("style");
      style.textContent = "::highlight(library-narration) { background-color: #5797ff66; }";
      contents.document.head.appendChild(style);
      registry.set("library-narration", new view.Highlight(range));
      return () => { registry.delete("library-narration"); style.remove(); };
    }
  }, [narratedSentence, ready, contentRevision]);
  useEffect(() => {
    const rendition = book.current?.rendition;
    if (!ready || !rendition) return;
    const saved = annotations.filter(item => item.epubCfi);
    const colors = { yellow: "#ffd54f", green: "#3fc56f", blue: "#4395ff", pink: "#f5609f" };
    for (const item of saved) rendition.annotations.highlight(item.epubCfi!, {}, undefined, `epub-highlight-${item.color}`, { fill: colors[item.color] ?? colors.yellow, "fill-opacity": ".35" });
    return () => { for (const item of saved) rendition.annotations.remove(item.epubCfi!, "highlight"); };
  }, [annotations, ready]);
  useEffect(() => {
    const item = annotations.find(annotation => annotation.id === annotationFocus?.id);
    if (ready && item?.epubCfi) void book.current?.rendition.display(item.epubCfi).catch(() => setError("Unable to open this highlight."));
  }, [annotationFocus, annotations, ready]);
  const move = (direction: "next" | "prev") => {
    const rendition = book.current?.rendition;
    if (rendition) void rendition[direction]().catch(() => setError("Unable to navigate this EPUB."));
  };
  useEffect(() => {
    const rendition = book.current?.rendition;
    if (!ready || !rendition) return;
    rendition.themes.register("library-light", { body: { background: "#fffdf7 !important", color: "#242424 !important" }, a: { color: "#245ac1 !important" } });
    rendition.themes.register("library-dark", { body: { background: "#20242a !important", color: "#e4e7eb !important" }, a: { color: "#9dbbff !important" } });
    if (paper !== "original") rendition.themes.select(`library-${paper}`);
    else if (paper === "original") rendition.themes.select("default");
  }, [paper, ready]);
  return <section className="library-epub-reader" aria-label="EPUB reader">
    <div className="library-epub-controls">
      <button disabled={!ready || bounds.start} onClick={() => move("prev")}>Previous</button>
      <button disabled={!ready || bounds.end} onClick={() => move("next")}>Next</button>
      <select aria-label="EPUB chapter" disabled={!ready} defaultValue="" onChange={event => {
        if (event.target.value) void book.current?.rendition.display(event.target.value).catch(() => setError("Unable to open chapter."));
        event.target.value = "";
      }}><option value="">Chapters</option>{chapters.map(chapter => <option key={chapter.href} value={chapter.href}>{chapter.label}</option>)}</select>
      <label>Text size <select value={size} onChange={event => {
        const next = Number(event.target.value); setSize(next); book.current?.rendition.themes.fontSize(`${next}%`);
      }}>{[80, 90, 100, 110, 120, 140, 160].map(value => <option key={value} value={value}>{value}%</option>)}</select></label>
      <label>Page theme <select value={paper} onChange={event => setPaper(event.target.value as typeof paper)}>
        <option value="original">Original</option><option value="light">Light</option><option value="dark">Dark</option>
      </select></label>
      <form onSubmit={event => {
        event.preventDefault();
        searchController.current?.abort();
        const controller = new AbortController();
        searchController.current = controller;
        if (!book.current || !query.trim()) { setHits([]); setSearchState("idle"); return; }
        setSearchState("searching"); setHits([]);
        void searchEpub(book.current, query, controller.signal).then(results => {
          if (!controller.signal.aborted) { setHits(results); setSearchState("done"); }
        }).catch(error => { if (!controller.signal.aborted) { setError(`EPUB search failed: ${error instanceof Error ? error.message : String(error)}`); setSearchState("error"); } });
      }}>
        <input type="search" aria-label="Search EPUB" placeholder="Search this EPUB" value={query} onChange={event => setQuery(event.target.value)} />
        <button disabled={!ready || !query.trim()}>Search</button>
      </form>
    </div>
    {selection && onHighlight && <div className="library-epub-selection"><button onClick={() => { onHighlight(selection.cfi, selection.quote); setSelection(null); }}>Save highlight</button><button onClick={() => setSelection(null)}>Dismiss</button></div>}
    {searchState !== "idle" && <div className="library-epub-results" role="status">
      {searchState === "searching" ? "Searching chapters…" : searchState === "error" ? "Unable to search this EPUB." : `${hits.length}${hits.length === 100 ? "+" : ""} matches`}
      <button onClick={() => { searchController.current?.abort(); setSearchState("idle"); }}>Close results</button>
      {hits.map((hit, index) => <button key={`${hit.cfi}-${index}`} onClick={() => {
        void book.current?.rendition.display(hit.cfi).catch(() => setError("Unable to open search result."));
        setSearchState("idle");
      }}>Chapter {hit.chapter}: {hit.excerpt}</button>)}
    </div>}
    {error && <p role="alert">{error}</p>}
    {!ready && !error && <p role="status">Loading EPUB…</p>}
    <div ref={host} className="library-epub-document" />
  </section>;
}
