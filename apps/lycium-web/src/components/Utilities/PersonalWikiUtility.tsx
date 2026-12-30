"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import "./personalWikiRefinements.css";
import { extractWikiLinks } from "./personalWikiLinks";

interface WikiPage {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

const STORAGE_KEY = "lycium_personal_wiki_v1";

const DEFAULT_PAGES: WikiPage[] = [
  {
    id: "home",
    title: "Home",
    content: "Welcome to your Personal Wiki.\n\nLink to other pages using [[Study Notes]] or [[Project Ideas]].",
    updatedAt: new Date().toISOString().slice(0, 10),
  },
  {
    id: "study-notes",
    title: "Study Notes",
    content: "Key concepts, summaries, and formulas.\n\nBack to [[Home]].",
    updatedAt: new Date().toISOString().slice(0, 10),
  },
];

export function PersonalWikiUtility() {
  const [pages, setPages] = useState<WikiPage[]>(DEFAULT_PAGES);
  const [activeId, setActiveId] = useState("home");
  const [newTitle, setNewTitle] = useState("");
  const [search, setSearch] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPages(parsed);
          setActiveId(parsed[0].id);
        }
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pages));
    } catch {
      // ignore
    }
  }, [pages, hydrated]);

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0];

  const createPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const existing = pages.find((p) => p.title.toLowerCase() === newTitle.trim().toLowerCase());
    if (existing) {
      setActiveId(existing.id);
      setSearch("");
      setNewTitle("");
      return;
    }
    const id = crypto.randomUUID();
    const page: WikiPage = {
      id,
      title: newTitle.trim(),
      content: `# ${newTitle.trim()}\n\n`,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setPages((prev) => [...prev, page]);
    setActiveId(id);
    setSearch("");
    setNewTitle("");
  };

  const updateContent = (content: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === activePage.id ? { ...p, content, updatedAt: new Date().toISOString().slice(0, 10) } : p))
    );
  };

  const openWikiLink = (title: string) => {
    title = title.trim();
    if (!title) return;
    setSearch("");
    const match = pages.find((p) => p.title.toLowerCase() === title.toLowerCase());
    if (match) {
      setActiveId(match.id);
    } else {
      const id = crypto.randomUUID();
      setPages((prev) => [...prev, { id, title, content: `# ${title}\n\n`, updatedAt: new Date().toISOString().slice(0, 10) }]);
      setActiveId(id);
    }
  };

  const linksInPage = extractWikiLinks(activePage.content);
  const backlinks = pages.filter((page) => page.id !== activePage.id && extractWikiLinks(page.content).some((title) => title.toLowerCase() === activePage.title.toLowerCase()));
  const normalizedSearch = search.trim().toLowerCase();
  const filteredPages = pages.filter((p) => p.title.toLowerCase().includes(normalizedSearch) || p.content.toLowerCase().includes(normalizedSearch));
  const exportWiki = () => {
    const markdown = pages.map((page) => `# ${page.title}\n\n${page.content.replace(/^#\s+[^\n]+\n?/, "").trim()}\n`).join("\n---\n\n");
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "lycium-personal-wiki.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="personal-wiki">
      <aside className="personal-wiki-sidebar">
        <div className="personal-wiki-tools">
        <input
          type="search"
          aria-label="Search wiki titles and page content"
          placeholder="Filter pages..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="button" onClick={exportWiki} disabled={!pages.length}><Download size={14} /> Export wiki</button>
        </div>
        <form onSubmit={createPage} className="flex gap-1">
          <input
            type="text"
            aria-label="New page title" placeholder="New page..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button type="submit" aria-label="Create page" className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white">
            +
          </button>
        </form>
        <nav className="personal-wiki-page-list" aria-label="Wiki pages">
          {filteredPages.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-current={p.id === activePage.id ? "page" : undefined}
              onClick={() => setActiveId(p.id)}
              className={`block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs ${
                p.id === activePage.id
                  ? "bg-indigo-600 font-medium text-white"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {p.title}
            </button>
          ))}
        </nav>
      </aside>

      <main className="personal-wiki-editor">
        <div className="personal-wiki-editor-header">
          <h2 className="text-base font-semibold">{activePage.title}</h2>
          <span className="text-xs text-slate-500">Updated {activePage.updatedAt}</span>
        </div>

        <textarea
          rows={14}
          value={activePage.content}
          onChange={(e) => updateContent(e.target.value)}
          aria-label={`Edit ${activePage.title}`}
          className="personal-wiki-textarea"
        />

        {linksInPage.length > 0 && (
          <div className="personal-wiki-links">
            <span className="text-slate-500">Linked pages:</span>
            {linksInPage.map((link, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => openWikiLink(link)}
                className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300"
              >
                [[{link}]]
              </button>
            ))}
          </div>
        )}
        <section className="personal-wiki-links" aria-label="Backlinks">
          <span>Linked from:</span>
          {backlinks.length === 0 ? <span>No incoming links</span> : backlinks.map((page) => <button type="button" key={page.id} onClick={() => setActiveId(page.id)}>{page.title}</button>)}
        </section>
      </main>
    </div>
  );
}
