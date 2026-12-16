"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, BookOpen, ChevronDown, Compass, Folder, Highlighter, Library, PanelLeftClose, PanelLeftOpen, RotateCcw } from "lucide-react";
import type { LibraryPublication } from "@lycium/contracts";
import { libraryRepository } from "./libraryRepository";
import { containDialogFocus } from "../../utils/dialogFocus";
import { librarySubjectCategories, librarySubjectCategory } from "./librarySubjectTaxonomy";
import "./librarySectionNavigation.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
function groupSubjects(publications: LibraryPublication[]) {
  const subjects = [...new Map(publications.flatMap((publication) => publication.subjects)
    .filter(Boolean)
    .map((subject) => [subject.toLocaleLowerCase(), subject])).values()]
    .sort((a, b) => a.localeCompare(b));
  return [...librarySubjectCategories.map(category => category.label as string), "Other subjects"]
    .map(label => ({ label, subjects: subjects.filter(subject => librarySubjectCategory(subject) === label) }))
    .filter(group => group.subjects.length > 0);
}

function NavLinks({ active, onNavigate }: { active: string; onNavigate?: () => void }) {
  const links = [
    { id: "discover", label: "Discover", href: `${basePath}/library`, icon: Compass },
    { id: "all", label: "All publications", href: `${basePath}/library?view=catalog`, icon: Library },
    { id: "my-library", label: "My Library", href: `${basePath}/library?view=catalog&tab=my-library`, icon: BookOpen },
    { id: "bookmarks", label: "Bookmarks", href: `${basePath}/library?view=catalog&tab=bookmarks`, icon: Bookmark },
    { id: "collections", label: "Collections", href: `${basePath}/library/collections`, icon: Folder },
    { id: "annotations", label: "Highlights and notes", href: `${basePath}/library/annotations`, icon: Highlighter },
  ];
  return <>
    <div className="library-section-nav-group">
      <p className="library-section-nav-heading">Library</p>
      {links.map(({ id, label, href, icon: Icon }) => <a key={id} href={href} title={label} aria-label={label} onClick={onNavigate} className={active === id ? "is-current" : ""} aria-current={active === id ? "page" : undefined}><Icon size={16} aria-hidden="true" /><span>{label}</span></a>)}
    </div>
  </>;
}

export default function LibrarySectionNavigation() {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [active, setActive] = useState("discover");
  const [loadFailed, setLoadFailed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const subjectGroups = useMemo(() => groupSubjects(publications), [publications]);

  useEffect(() => {
    if (!mobileOpen) return;
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const desktop = window.matchMedia("(min-width: 1021px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      if (dialog.open) dialog.close();
      mobileTriggerRef.current?.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  const closeMobileNav = () => setMobileOpen(false);

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("lycium-library-nav-collapsed") === "true"); } catch { /* Optional preference. */ }
    const params = new URLSearchParams(window.location.search);
    const path = window.location.pathname;
    setActive(path.includes("/library/annotations") ? "annotations" : path.includes("/library/collections") ? "collections" : params.get("tab") === "my-library" ? "my-library" : params.get("tab") === "bookmarks" ? "bookmarks" : params.get("view") === "catalog" || path.includes("/library/subject") || path.includes("/library/publication") ? "all" : "discover");
    libraryRepository.listPublications()
      .then(setPublications)
      .catch(() => setLoadFailed(true));
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("lycium-library-nav-collapsed", String(next)); } catch { /* Optional preference. */ }
  };

  const subjectLinks = subjectGroups.map((group) => <details className="library-section-subject-group" key={group.label}>
    <summary><h3>{group.label}</h3><ChevronDown size={14} aria-hidden="true" /></summary>
    {group.subjects.map((subject) => <a key={subject} href={`${basePath}/library/subject?subject=${encodeURIComponent(subject)}`}>{subject}</a>)}
  </details>);

  return <>
    <aside className={`library-section-sidebar${collapsed ? " is-collapsed" : ""}`} aria-label="Library navigation">
      <button type="button" className="library-section-collapse" aria-label={collapsed ? "Expand Library navigation" : "Collapse Library navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"} aria-expanded={!collapsed} onClick={toggleCollapsed}>
        {collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}{!collapsed && <span>Collapse sidebar</span>}
      </button>
      <NavLinks active={active} />
      {!collapsed && <div className="library-section-nav-group library-section-browse">
        <p className="library-section-nav-heading">Browse subjects</p>
        {loadFailed ? <p className="library-section-nav-muted">Subject browsing is temporarily unavailable.</p> : subjectGroups.length ? subjectLinks : <p className="library-section-nav-muted">Subjects appear as publications are added.</p>}
      </div>}
    </aside>
    <div className="library-section-mobile-nav">
      <button ref={mobileTriggerRef} className="library-section-mobile-trigger" type="button" aria-expanded={mobileOpen} aria-controls="library-mobile-navigation" onClick={() => setMobileOpen((open) => !open)}>
        <Compass size={16} aria-hidden="true" /> Library navigation <ChevronDown size={15} aria-hidden="true" />
      </button>
      {mobileOpen && <dialog ref={mobileDialogRef} id="library-mobile-navigation" className="library-section-mobile-panel" aria-label="Library navigation" onKeyDown={containDialogFocus} onCancel={event => { event.preventDefault(); closeMobileNav(); }} onClick={event => { if (event.target === event.currentTarget) closeMobileNav(); }}>
        <nav aria-label="Library navigation">
        <div className="library-section-mobile-content">
        <button type="button" className="library-section-drawer-close" onClick={closeMobileNav}>Close navigation</button>
        <NavLinks active={active} onNavigate={closeMobileNav} />
        <div className="library-section-nav-group library-section-browse">
          <p className="library-section-nav-heading">Browse subjects</p>
          {loadFailed ? <p className="library-section-nav-muted">Subject browsing is temporarily unavailable.</p> : subjectGroups.length ? subjectGroups.map((group) => <details className="library-section-subject-group" key={group.label}>
            <summary><h3>{group.label}</h3><ChevronDown size={14} aria-hidden="true" /></summary>
            {group.subjects.map((subject) => <a key={subject} onClick={closeMobileNav} href={`${basePath}/library/subject?subject=${encodeURIComponent(subject)}`}>{subject}</a>)}
          </details>) : <p className="library-section-nav-muted">Subjects appear as publications are added.</p>}
        </div>
        <a className="library-section-nav-refresh" onClick={closeMobileNav} href={`${basePath}/library`}><RotateCcw size={14} /> Return to Discover</a>
        </div>
        </nav>
      </dialog>}
    </div>
  </>;
}
