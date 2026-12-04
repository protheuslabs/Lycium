"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseCourseSession } from "../courseTypes";
import {
  hostedSupabaseCourseEnrollmentRepository,
  type LyciumCourseEnrollment,
} from "../runtime/supabaseCourseEnrollmentRepository";

export function useCourseEnrollments(session: SupabaseCourseSession | null) {
  const [enrollments, setEnrollments] = useState<LyciumCourseEnrollment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!session) {
      setEnrollments([]);
      setLoading(false);
      setError("");
      return;
    }
    if (!hostedSupabaseCourseEnrollmentRepository) {
      setEnrollments([]);
      setLoading(false);
      setError("Course enrollment is not configured.");
      return;
    }
    setLoading(true);
    setError("");
    void hostedSupabaseCourseEnrollmentRepository.listMine(session.accessToken)
      .then(rows => { if (!cancelled) setEnrollments(rows); })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Unable to load enrolled courses.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [session]);

  const enroll = useCallback(async (courseId: string) => {
    if (!session) throw new Error("Sign in to enroll in a course.");
    if (!hostedSupabaseCourseEnrollmentRepository) throw new Error("Course enrollment is not configured.");
    const row = await hostedSupabaseCourseEnrollmentRepository.enroll(courseId, session.accessToken);
    setEnrollments(current => current.some(item => item.course_id === row.course_id)
      ? current.map(item => item.course_id === row.course_id ? row : item)
      : [row, ...current]);
    return row;
  }, [session]);

  const updateStatus = useCallback(async (courseId: string, status: LyciumCourseEnrollment["status"]) => {
    if (!session) throw new Error("Sign in to update course enrollment.");
    if (!hostedSupabaseCourseEnrollmentRepository) throw new Error("Course enrollment is not configured.");
    const row = await hostedSupabaseCourseEnrollmentRepository.updateStatus(courseId, status, session.accessToken);
    setEnrollments(current => current.map(item => item.course_id === courseId ? row : item));
    return row;
  }, [session]);

  return { enrollments, enrolledCourseIds: enrollments.filter(item => item.status === "active").map(item => item.course_id), loading, error, enroll, updateStatus };
}
