"use client";

import { useRef, useState } from "react";
import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import { parseAssessmentDocument } from "../Assessments/assessmentModel";
import type { EmbedPermissions } from "../Embedding/embedProtocol";
import type { ContentBlock, QuizProgressStatusHandler, QuizSubmissionStatusHandler } from "./contentViewTypes";

export default function CourseAssessmentEmbed({ block, editing, onChange, activityId, onSubmissionChange, onProgressChange }: {
  block: ContentBlock;
  editing: boolean;
  onChange?: (block: ContentBlock) => void;
  activityId: string;
  onSubmissionChange: QuizSubmissionStatusHandler;
  onProgressChange: QuizProgressStatusHandler;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const documentValue = block.assessmentDocument;
  const passingScore = documentValue && typeof documentValue === "object" && "passingScore" in documentValue
    ? Number((documentValue as { passingScore?: unknown }).passingScore ?? 70)
    : 70;
  const readFile = async (file: File) => {
    try {
      const assessment = parseAssessmentDocument(JSON.parse(await file.text()));
      onChange?.({ ...block, assessmentRef: assessment.id, assessmentVersion: assessment.revision, assessmentDocument: assessment, title: assessment.title });
      setError("Attached " + assessment.title + " revision " + assessment.revision + ".");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That is not a valid Lycium Assessment V1 document.");
    }
  };
  if (editing) return <div className="course-assessment-attach">
    <p><strong>{block.title || "Standalone assessment"}</strong></p>
    <p>{block.assessmentRef ? "Assessment " + block.assessmentRef + " · Revision " + (block.assessmentVersion ?? "unknown") : "Attach an exported Lycium assessment JSON document."}</p>
    <input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = ""; }}/>
    <button type="button" onClick={() => fileRef.current?.click()}>Choose assessment document</button>
    <p role="status">{error}</p>
  </div>;
  if (!documentValue) return <p className="source-missing">This course revision does not include its referenced assessment artifact.</p>;
  const permissions: EmbedPermissions = { allowInteraction: true, allowAssistance: false };
  return <NativeApplicationEmbed applicationId="assessment" title={block.title || "Course assessment"} maxWidth={1000} height={650} config={{ assessmentDocument: documentValue }} permissions={permissions} onComplete={result => {
    const value = result && typeof result === "object" ? result as { scorePercentage?: unknown } : {};
    const score = typeof value.scorePercentage === "number" ? value.scorePercentage : null;
    onSubmissionChange(activityId, true);
    onProgressChange(activityId, { submitted: true, inProgress: false, timed: false, passed: score === null || score >= passingScore });
  }}/>;
}
