"use client";

import { useEffect, useState } from "react";
import { BookOpen, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { LibraryPublication } from "@lycium/contracts";
import { groupLibrarySubjects } from "./librarySubjectTaxonomy";
import styles from "./libraryCatalogNavigation.module.css";

type Props = {
  publications: LibraryPublication[];
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
};

export function LibraryCatalogNavigation({ publications, selectedSubject, onSelectSubject }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const groups = groupLibrarySubjects(publications.map(publication => publication.subjects));

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("lycium-library-nav-collapsed:v1") === "true"); } catch { /* Navigation preference is optional. */ }
  }, []);

  const toggleCollapsed = () => setCollapsed(value => {
    const next = !value;
    try { localStorage.setItem("lycium-library-nav-collapsed:v1", String(next)); } catch { /* Navigation preference is optional. */ }
    return next;
  });

  return <aside className={`library-catalog-navigation ${collapsed ? "is-collapsed" : ""} ${styles.navigation} ${collapsed ? styles.collapsed : ""}`} data-mobile-open={mobileOpen} aria-label="Library browsing">
    <div className={styles.header}>
      <span>Browse</span>
      <button className={styles.desktopToggle} type="button" aria-label={collapsed ? "Expand Library navigation" : "Collapse Library navigation"} onClick={toggleCollapsed}>
        {collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}
      </button>
      <button className={styles.mobileToggle} type="button" aria-expanded={mobileOpen} onClick={() => setMobileOpen(value => !value)}>
        <BookOpen size={16}/><span>{mobileOpen ? "Hide subjects" : "Browse subjects"}</span>
      </button>
    </div>
    <nav className={styles.body} aria-label="Academic subjects">
      <button className={styles.subject} type="button" aria-pressed={selectedSubject === "All subjects"} title="All subjects" onClick={() => { onSelectSubject("All subjects"); setMobileOpen(false); }}>
        <BookOpen size={15}/><span>All subjects</span>
      </button>
      {groups.map(group => <section className={styles.group} key={group.label} aria-label={group.label}>
        {!collapsed && <h2>{group.label}</h2>}
        {group.subjects.map(subject => <button className={styles.subject} type="button" key={subject} aria-pressed={selectedSubject === subject} title={subject} onClick={() => { onSelectSubject(subject); setMobileOpen(false); }}>
          <span className={styles.subjectMarker} aria-hidden="true"/><span>{subject}</span>
        </button>)}
      </section>)}
      {!groups.length && !collapsed && <p className={styles.empty}>Subjects appear as the catalog grows.</p>}
    </nav>
  </aside>;
}
