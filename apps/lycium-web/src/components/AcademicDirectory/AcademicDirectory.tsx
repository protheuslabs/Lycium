"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Building2, ExternalLink, Search } from "lucide-react";
import { academicDirectoryRepository, type AcademicCatalogCourse, type AcademicInstitution } from "./academicDirectoryRepository";
import "./AcademicDirectory.css";

export default function AcademicDirectory() {
  const [institutions, setInstitutions] = useState<AcademicInstitution[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [courses, setCourses] = useState<AcademicCatalogCourse[]>([]);
  const [institutionQuery, setInstitutionQuery] = useState("");
  const [courseQuery, setCourseQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!academicDirectoryRepository) {
      setError("The hosted Academic Directory is not configured in this deployment.");
      setLoading(false);
      return;
    }
    academicDirectoryRepository.listInstitutions().then(rows => {
      if (!active) return;
      setInstitutions(rows);
      setSelectedId(rows[0]?.id ?? "");
      setLoading(false);
    }).catch(cause => {
      if (active) {
        setError(cause instanceof Error ? cause.message : "The directory could not be loaded.");
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedId || !academicDirectoryRepository) {
      setCourses([]);
      return;
    }
    academicDirectoryRepository.listCourses(selectedId, courseQuery).then(rows => {
      if (active) setCourses(rows);
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : "Courses could not be loaded.");
    });
    return () => { active = false; };
  }, [selectedId, courseQuery]);

  const visibleInstitutions = useMemo(() => institutions.filter(institution =>
    institution.name.toLocaleLowerCase().includes(institutionQuery.trim().toLocaleLowerCase())), [institutions, institutionQuery]);
  const selectedInstitution = institutions.find(institution => institution.id === selectedId);

  return <main className="academic-directory" id="main-content">
    <header className="academic-directory-heading">
      <div><p className="academic-directory-eyebrow">Lycium Catalog</p><h1>Academic Directory</h1>
        <p>Find official course information and related Lycium learning resources.</p></div>
      <Link href="/Lycium/catalog" className="academic-directory-back">Back to courses</Link>
    </header>
    {error && <p className="academic-directory-message" role="status">{error}</p>}
    <div className="academic-directory-layout">
      <aside className="academic-directory-institutions" aria-label="Institutions">
        <label className="academic-directory-search"><Search size={17}/><input aria-label="Search institutions" value={institutionQuery} onChange={event => setInstitutionQuery(event.target.value)} placeholder="Search institutions" /></label>
        {loading ? <p>Loading institutions…</p> : visibleInstitutions.length ? visibleInstitutions.map(institution =>
          <button key={institution.id} type="button" className={selectedId === institution.id ? "is-active" : ""} onClick={() => setSelectedId(institution.id)}>
            <Building2 size={18}/><span>{institution.name}</span>
          </button>) : <p>No published institutions found.</p>}
      </aside>
      <section className="academic-directory-results" aria-live="polite">
        {selectedInstitution ? <>
          <div className="academic-directory-institution-heading"><div><p className="academic-directory-eyebrow">Institution</p><h2>{selectedInstitution.name}</h2></div>
            {selectedInstitution.website_url && <a href={selectedInstitution.website_url} target="_blank" rel="noreferrer">Official website <ExternalLink size={15}/></a>}</div>
          <label className="academic-directory-search"><Search size={17}/><input aria-label="Search courses" value={courseQuery} onChange={event => setCourseQuery(event.target.value)} placeholder="Search by subject, course number, or title" /></label>
          <h3>Catalog courses</h3>
          {courses.length ? <div className="academic-directory-course-list">{courses.map(course => <article key={course.id}>
            <div><p className="academic-directory-course-code">{course.subject_code} {course.course_number}</p><h4>{course.title}</h4>
              {course.description && <p>{course.description}</p>}
              <div className="academic-directory-meta">{course.credits != null && <span>Credits: {typeof course.credits === "string" ? course.credits : JSON.stringify(course.credits)}</span>}{course.prerequisites?.length > 0 && <span>Prerequisites: {course.prerequisites.join(", ")}</span>}</div>
            </div>
            <div className="academic-directory-course-actions">{course.course_url && <a href={course.course_url} target="_blank" rel="noreferrer">Official source <ExternalLink size={14}/></a>}<span><BookOpen size={15}/> Lycium resource pending</span></div>
          </article>)}</div> : <p className="academic-directory-empty">{courseQuery ? "No courses match this search." : "No published courses are available for this institution yet."}</p>}
        </> : <div className="academic-directory-empty">Select an institution to browse its catalog.</div>}
      </section>
    </div>
  </main>;
}
