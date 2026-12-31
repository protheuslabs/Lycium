import { calculateGpa, combineGpaPeriods } from "./AcademicUtilityModel";
import type { GradeScale } from "./AcademicUtilityModel";

export type TrackedCourse = { id: string; name: string; credits: number; grade: string };
export type GradeTerm = { id: string; name: string; courses: TrackedCourse[] };
export type GradeTrackerData = { scale: GradeScale; courses: TrackedCourse[]; terms: GradeTerm[] };
export const DEFAULT_GRADE_TRACKER: GradeTrackerData = { scale: "4.0", courses: [], terms: [] };
const LETTER_GRADES = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F"];

export function normalizeGradeTracker(raw: unknown): GradeTrackerData {
  if (!raw || typeof raw !== "object") return DEFAULT_GRADE_TRACKER;
  const value = raw as Partial<GradeTrackerData>;
  const scale: GradeScale = value.scale === "4.3" || value.scale === "5.0" ? value.scale : "4.0";
  const normalizeCourses = (rawCourses: unknown): TrackedCourse[] => Array.isArray(rawCourses) ? rawCourses.filter((course): course is TrackedCourse => Boolean(course && typeof course.id === "string" && typeof course.name === "string" && course.name.trim() && typeof course.grade === "string" && LETTER_GRADES.includes(course.grade.toUpperCase()) && Number.isFinite(course.credits) && course.credits > 0 && course.credits <= 99)).map(course => ({ ...course, name: course.name.trim(), grade: course.grade.toUpperCase() })) : [];
  const courses = normalizeCourses(value.courses);
  const terms: GradeTerm[] = Array.isArray(value.terms) ? value.terms.filter((term): term is GradeTerm => Boolean(term && typeof term.id === "string" && typeof term.name === "string" && term.name.trim())).map(term => ({ ...term, name: term.name.trim(), courses: normalizeCourses(term.courses) })).filter(term => term.courses.length > 0) : [];
  return { scale, courses, terms };
}

export function addTrackedCourse(data: GradeTrackerData, course: TrackedCourse): GradeTrackerData {
  const normalized = normalizeGradeTracker({ ...data, courses: [...data.courses, course] });
  if (normalized.courses.length !== data.courses.length + 1) throw new Error("Enter a course name, a supported letter grade, and credits greater than zero.");
  return normalized;
}

export function updateTrackedCourse(data: GradeTrackerData, id: string, patch: Partial<Omit<TrackedCourse, "id">>): GradeTrackerData {
  const next = normalizeGradeTracker({ ...data, courses: data.courses.map(course => course.id === id ? { ...course, ...patch } : course) });
  if (next.courses.length !== data.courses.length) throw new Error("Enter a course name, a supported letter grade, and credits greater than zero.");
  return next;
}

export function removeTrackedCourse(data: GradeTrackerData, id: string): GradeTrackerData {
  return { ...data, courses: data.courses.filter(course => course.id !== id) };
}

export function archiveGradeTerm(data: GradeTrackerData, term: GradeTerm): GradeTrackerData {
  if (!term.name.trim() || data.courses.length === 0) throw new Error("Add at least one course and enter a semester name before saving history.");
  if (data.terms.some(existing => existing.id === term.id)) throw new Error("That semester is already in your grade history.");
  return { ...data, courses: [], terms: [...data.terms, { ...term, name: term.name.trim(), courses: data.courses.map(course => ({ ...course })) }] };
}

export function reopenGradeTerm(data: GradeTrackerData, id: string): GradeTrackerData {
  if (data.courses.length) throw new Error("Save or clear your current courses before reopening a semester.");
  const term = data.terms.find(item => item.id === id);
  if (!term) return data;
  return { ...data, courses: term.courses.map(course => ({ ...course })), terms: data.terms.filter(item => item.id !== id) };
}

export function removeGradeTerm(data: GradeTrackerData, id: string): GradeTrackerData {
  return { ...data, terms: data.terms.filter(term => term.id !== id) };
}

export function termGpa(data: GradeTrackerData): number | null {
  if (!data.courses.length) return null;
  return calculateGpa(data.courses.map(course => course.grade).join(","), data.courses.map(course => String(course.credits)).join(","), data.scale);
}

export function termCredits(data: GradeTrackerData): number {
  return data.courses.reduce((sum, course) => sum + course.credits, 0);
}

export function historicalTermGpa(term: GradeTerm, scale: GradeScale): number | null {
  if (!term.courses.length) return null;
  return calculateGpa(term.courses.map(course => course.grade).join(","), term.courses.map(course => String(course.credits)).join(","), scale);
}

export function cumulativeGradeGpa(data: GradeTrackerData): number | null {
  const periods = [...data.terms.flatMap(term => { const gpa = historicalTermGpa(term, data.scale); const credits = term.courses.reduce((total, course) => total + course.credits, 0); return gpa === null ? [] : [{ gpa, credits }]; }), ...(data.courses.length && termGpa(data) !== null ? [{ gpa: termGpa(data)!, credits: termCredits(data) }] : [])];
  return periods.length ? combineGpaPeriods(periods) : null;
}

export { LETTER_GRADES };
