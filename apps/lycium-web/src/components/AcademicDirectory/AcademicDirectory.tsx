"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Building2, ExternalLink, Search } from "lucide-react";
import { academicDirectoryRepository, type AcademicCatalogCourse, type AcademicCourseEvidence, type AcademicCourseMapping, type AcademicInstitution } from "./academicDirectoryRepository";
import { getCoursePath } from "../../utils/courseRouting";
import "./AcademicDirectory.css";

export default function AcademicDirectory() {
  const [institutions, setInstitutions] = useState<AcademicInstitution[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [courses, setCourses] = useState<AcademicCatalogCourse[]>([]);
  const [institutionQuery, setInstitutionQuery] = useState("");
  const [courseQuery, setCourseQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [expandedCourseId, setExpandedCourseId] = useState("");
  const [courseDetails, setCourseDetails] = useState<Record<string, { evidence: AcademicCourseEvidence[]; mappings: AcademicCourseMapping[] }>>({});
  const [detailsError, setDetailsError] = useState("");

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

  const toggleCourseDetails = async (courseId: string) => {
    if (expandedCourseId === courseId) {
      setExpandedCourseId("");
      return;
    }
    setExpandedCourseId(courseId);
    setDetailsError("");
    if (courseDetails[courseId] || !academicDirectoryRepository) return;
    try {
      const [evidence, mappings] = await Promise.all([
        academicDirectoryRepository.getCourseEvidence(courseId),
        academicDirectoryRepository.getCourseMappings(courseId),
      ]);
      setCourseDetails(current => ({ ...current, [courseId]: { evidence, mappings } }));
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : "Course evidence could not be loaded.");
    }
  };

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
            <div className="academic-directory-course-actions">{course.course_url && <a href={course.course_url} target="_blank" rel="noreferrer">Official source <ExternalLink size={14}/></a>}<button type="button" onClick={() => void toggleCourseDetails(course.id)}>{expandedCourseId === course.id ? "Hide details" : "Syllabus and Lycium resources"}</button></div>
            {expandedCourseId === course.id && <div className="academic-directory-course-details">
              {detailsError && <p role="status">{detailsError}</p>}
              <h5>Curriculum evidence</h5>
              {(courseDetails[course.id]?.evidence ?? []).length ? courseDetails[course.id]!.evidence.map(evidence => <section key={evidence.id}>
                <strong>{evidence.evidence_type === "curriculum" ? "Catalog learning outcomes" : evidence.evidence_type}</strong>
                <span className={`academic-directory-evidence-status status-${evidence.verification_status}`}>{evidence.verification_status}</span>
                {evidence.academic_term && <span>{evidence.academic_term}</span>}
                {evidence.learning_objectives.length > 0 && <ul>{evidence.learning_objectives.map((item, index) => <li key={index}>{typeof item === "string" ? item : JSON.stringify(item)}</li>)}</ul>}
                {evidence.topic_coverage.length > 0 && <p>Topics: {evidence.topic_coverage.map(item => typeof item === "string" ? item : JSON.stringify(item)).join(", ")}</p>}
                {evidence.required_materials.length > 0 && <p>Materials: {evidence.required_materials.map(item => typeof item === "string" ? item : JSON.stringify(item)).join(", ")}</p>}
              </section>) : <p>No syllabus or additional curriculum evidence is registered. Catalog information is shown above.</p>}
              <h5>Lycium learning resources</h5>
              {(courseDetails[course.id]?.mappings ?? []).length ? courseDetails[course.id]!.mappings.map(mapping => <section key={mapping.id}>
                <strong>{mapping.courseTitle}</strong><span>{mapping.mapping_status} · {mapping.verification_status}</span>
                {mapping.rationale && <p>{mapping.rationale}</p>}
                <Link href={getCoursePath({ key: `hosted:${mapping.courseId}`, title: mapping.courseTitle })}>Open Lycium course <BookOpen size={14}/></Link>
              </section>) : <p>No Lycium course is mapped yet.</p>}
            </div>}
          </article>)}</div> : <p className="academic-directory-empty">{courseQuery ? "No courses match this search." : "No published courses are available for this institution yet."}</p>}
        </> : <div className="academic-directory-empty">Select an institution to browse its catalog.</div>}
      </section>
    </div>
  </main>;
}
