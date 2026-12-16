"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookOpen, ChevronDown, Compass, Folder, Library, RotateCcw } from "lucide-react";
import type { LibraryPublication } from "@lycium/contracts";
import { libraryRepository } from "./libraryRepository";
import "./librarySectionNavigation.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const academicGroups = [
  { label: "Mathematics", test: /math|algebra|calculus|statistics|probability|geometry|arithmetic|discrete/i },
  { label: "Library & information science", test: /library|information science|archiv/i },
  { label: "Natural sciences", test: /chem|biology|physics|earth|geology|astronomy|natural science|life science|physical science|anatomy/i },
  { label: "Engineering", test: /engineer|electrical|mechanical|civil|materials|robotics/i },
  { label: "Computer science", test: /computer|programming|software|data science|database|algorithm|network/i },
  { label: "Business & economics", test: /business|econom|account|finance|management|marketing/i },
  { label: "Health sciences", test: /health|medicine|nursing|public health|pharmacy/i },
  { label: "Humanities & social sciences", test: /humanit|history|philosophy|literature|sociology|social science|psychology|education/i },
];

function groupSubjects(publications: LibraryPublication[]) {
  const subjects = [...new Map(publications.flatMap((publication) => publication.subjects)
    .filter(Boolean)
    .map((subject) => [subject.toLocaleLowerCase(), subject])).values()]
    .sort((a, b) => a.localeCompare(b));
  const groups = academicGroups.map((group) => ({
    label: group.label,
    subjects: subjects.filter((subject) => group.test.test(subject)),
  })).filter((group) => group.subjects.length > 0);
  const assigned = new Set(groups.flatMap((group) => group.subjects.map((subject) => subject.toLocaleLowerCase())));
  const other = subjects.filter((subject) => !assigned.has(subject.toLocaleLowerCase()));
  if (other.length) groups.push({ label: "Other subjects", subjects: other });
  return groups;
}

function NavLinks({ active }: { active: string }) {
  const links = [
    { id: "discover", label: "Discover", href: `${basePath}/library`, icon: Compass },
    { id: "all", label: "All publications", href: `${basePath}/library?view=catalog`, icon: Library },
    { id: "my-library", label: "My Library", href: `${basePath}/library?view=catalog&tab=my-library`, icon: BookOpen },
    { id: "bookmarks", label: "Bookmarks", href: `${basePath}/library?view=catalog&tab=bookmarks`, icon: Bookmark },
    { id: "collections", label: "Collections", href: `${basePath}/library/collections`, icon: Folder },
  ];
  return <>
    <div className="library-section-nav-group">
      <p className="library-section-nav-heading">Library</p>
      {links.map(({ id, label, href, icon: Icon }) => <a key={id} href={href} className={active === id ? "is-current" : ""} aria-current={active === id ? "page" : undefined}><Icon size={16} aria-hidden="true" /><span>{label}</span></a>)}
    </div>
  </>;
}

export default function LibrarySectionNavigation() {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [active, setActive] = useState("discover");
  const [loadFailed, setLoadFailed] = useState(false);
  const subjectGroups = useMemo(() => groupSubjects(publications), [publications]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const path = window.location.pathname;
    setActive(path.includes("/library/collections") ? "collections" : params.get("tab") === "my-library" ? "my-library" : params.get("tab") === "bookmarks" ? "bookmarks" : params.get("view") === "catalog" || path.includes("/library/subject") || path.includes("/library/publication") ? "all" : "discover");
    libraryRepository.listPublications()
      .then(setPublications)
      .catch(() => setLoadFailed(true));
  }, []);

  const subjectLinks = subjectGroups.map((group) => <details className="library-section-subject-group" key={group.label}>
    <summary><h3>{group.label}</h3><ChevronDown size={14} aria-hidden="true" /></summary>
    {group.subjects.map((subject) => <a key={subject} href={`${basePath}/library/subject?subject=${encodeURIComponent(subject)}`}>{subject}</a>)}
  </details>);

  return <>
    <aside className="library-section-sidebar" aria-label="Library navigation">
      <NavLinks active={active} />
      <div className="library-section-nav-group library-section-browse">
        <p className="library-section-nav-heading">Browse subjects</p>
        {loadFailed ? <p className="library-section-nav-muted">Subject browsing is temporarily unavailable.</p> : subjectLinks.length ? subjectLinks : <p className="library-section-nav-muted">Subjects appear as publications are added.</p>}
      </div>
    </aside>
    <details className="library-section-mobile-nav">
      <summary><Compass size={16} /> Library navigation <ChevronDown size={15} /></summary>
      <div className="library-section-mobile-content">
        <NavLinks active={active} />
        <div className="library-section-nav-group library-section-browse">
          <p className="library-section-nav-heading">Browse subjects</p>
          {loadFailed ? <p className="library-section-nav-muted">Subject browsing is temporarily unavailable.</p> : subjectLinks.length ? subjectLinks : <p className="library-section-nav-muted">Subjects appear as publications are added.</p>}
        </div>
        <a className="library-section-nav-refresh" href={`${basePath}/library`}><RotateCcw size={14} /> Return to Discover</a>
      </div>
    </details>
  </>;
}
