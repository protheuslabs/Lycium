import { calculateGpa } from "./AcademicUtilityModel";
import type { GradeScale } from "./AcademicUtilityModel";

export type TrackedCourse = { id: string; name: string; credits: number; grade: string };
export type GradeTrackerData = { scale: GradeScale; courses: TrackedCourse[] };
export const DEFAULT_GRADE_TRACKER: GradeTrackerData = { scale: "4.0", courses: [] };
const LETTER_GRADES = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F"];

export function normalizeGradeTracker(raw: unknown): GradeTrackerData {
  if (!raw || typeof raw !== "object") return DEFAULT_GRADE_TRACKER;
  const value = raw as Partial<GradeTrackerData>;
  const scale: GradeScale = value.scale === "4.3" || value.scale === "5.0" ? value.scale : "4.0";
  const courses = Array.isArray(value.courses) ? value.courses.filter((course): course is TrackedCourse => Boolean(course && typeof course.id === "string" && typeof course.name === "string" && course.name.trim() && typeof course.grade === "string" && LETTER_GRADES.includes(course.grade) && Number.isFinite(course.credits) && course.credits > 0 && course.credits <= 99)).map(course => ({ ...course, name: course.name.trim(), grade: course.grade.toUpperCase() })) : [];
  return { scale, courses };
}

export function addTrackedCourse(data: GradeTrackerData, course: TrackedCourse): GradeTrackerData {
  const normalized = normalizeGradeTracker({ scale: data.scale, courses: [...data.courses, course] });
  if (normalized.courses.length !== data.courses.length + 1) throw new Error("Enter a course name, a supported letter grade, and credits greater than zero.");
  return normalized;
}

export function updateTrackedCourse(data: GradeTrackerData, id: string, patch: Partial<Omit<TrackedCourse, "id">>): GradeTrackerData {
  return normalizeGradeTracker({ ...data, courses: data.courses.map(course => course.id === id ? { ...course, ...patch } : course) });
}

export function removeTrackedCourse(data: GradeTrackerData, id: string): GradeTrackerData {
  return { ...data, courses: data.courses.filter(course => course.id !== id) };
}

export function termGpa(data: GradeTrackerData): number | null {
  if (!data.courses.length) return null;
  return calculateGpa(data.courses.map(course => course.grade).join(","), data.courses.map(course => String(course.credits)).join(","), data.scale);
}

export function termCredits(data: GradeTrackerData): number {
  return data.courses.reduce((sum, course) => sum + course.credits, 0);
}

export { LETTER_GRADES };
