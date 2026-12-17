"use client";

import { useEffect, useState } from "react";
import type { LibraryPublication } from "@lycium/contracts";
import TopBar from "../TopBar/TopBar";
import LibrarySectionNavigation from "./LibrarySectionNavigation";
import { listLibraryAnnotations, type LibraryAnnotation } from "./libraryAnnotations";
import { libraryRepository } from "./libraryRepository";
import "./libraryCollections.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");

export default function LibraryAnnotationsPage() {
  const [annotations, setAnnotations] = useState<LibraryAnnotation[]>([]);
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [query, setQuery] = useState("");
  const [color, setColor] = useState("all");
  useEffect(() => {
    setAnnotations(listLibraryAnnotations());
    void libraryRepository.listPublications().then(setPublications).catch(() => {});
  }, []);
  const titles = new Map(publications.map(book => [book.id, book.title]));
  const results = annotations.filter(item => (color === "all" || item.color === color) &&
    [item.quote, item.note, titles.get(item.publicationId)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  function link(item: LibraryAnnotation) {
    const params = new URLSearchParams({ book: item.publicationId, edition: item.editionId, section: item.sectionId, annotation: item.id });
    if (item.pageNumber) { params.set("page", String(item.pageNumber)); params.set("mode", "original"); }
    return `${basePath}/library?${params}`;
  }
  return <div className="library-navigation-shell"><LibrarySectionNavigation /><div className="library-navigation-app">
    <div className="library-collections-page"><TopBar currentPage="library" />
      <main className="library-collections-main" id="main-content">
        <header className="library-collections-header"><div><p className="library-collections-eyebrow">YOUR LIBRARY</p>
          <h1>Highlights and notes</h1><p>Annotations saved on this browser, across your publications.</p></div></header>
        <div className="library-collection-create"><label htmlFor="annotation-search">Search annotations</label>
          <div><input id="annotation-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search highlights, notes or books" />
            <select aria-label="Highlight color" value={color} onChange={event => setColor(event.target.value)}>
              {["all", "yellow", "green", "blue", "pink"].map(value => <option key={value} value={value}>{value === "all" ? "All colors" : value}</option>)}
            </select></div></div>
        <section className="library-collection-content" aria-label="Annotations">
          {results.length ? <ul className="library-collection-books">{results.map(item => <li key={`${item.editionId}:${item.id}`}>
            <a href={link(item)}><span><strong>{titles.get(item.publicationId) ?? item.publicationId}{item.pageNumber ? ` · p. ${item.pageNumber}` : ""}</strong>
              <small>{item.quote}</small>{item.note && <small>{item.note}</small>}</span></a>
          </li>)}</ul> : <div className="library-collection-empty"><p>{annotations.length ? "No matching annotations." : "No highlights or notes yet."}</p>
            <span>Select text in a book to create an annotation.</span></div>}
        </section>
      </main>
    </div>
  </div></div>;
}
