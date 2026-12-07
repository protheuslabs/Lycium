

import type {
LyciumCourseGenerationJob,LyciumGenerationInputFilePayload
} from "@lycium/contracts";

export const ACTIVE_COURSE_GENERATION_JOB_STORAGE_KEY = "lycium.activeCourseGenerationJobId";

export function generationWorkflowMessage(job: LyciumCourseGenerationJob): string {
  const status = job.workflow_status;
  const message = status && typeof status === "object" && "message" in status ? status.message : null;
  return typeof message === "string" && message.trim()
    ? message
    : job.message || job.current_stage || "Generating course...";
}

export function readActiveGenerationJobId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_COURSE_GENERATION_JOB_STORAGE_KEY);
}

export function writeActiveGenerationJobId(jobId: string | number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTIVE_COURSE_GENERATION_JOB_STORAGE_KEY, String(jobId));
}

export function clearActiveGenerationJobId(jobId?: string | number): void {
  if (typeof window === "undefined") return;
  if (jobId === undefined || window.localStorage.getItem(ACTIVE_COURSE_GENERATION_JOB_STORAGE_KEY) === String(jobId)) {
    window.localStorage.removeItem(ACTIVE_COURSE_GENERATION_JOB_STORAGE_KEY);
  }
}

export function fileToGenerationPayload(file: File): Promise<LyciumGenerationInputFilePayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",").pop() || "" : result;
      resolve({
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        base64,
      });
    };
    reader.readAsDataURL(file);
  });
}
