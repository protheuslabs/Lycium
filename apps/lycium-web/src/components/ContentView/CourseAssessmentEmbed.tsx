"use client";

import { useEffect, useRef, useState } from "react";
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
  const [referenceId, setReferenceId] = useState(block.assessmentRef ?? "");
  const [referenceVersion, setReferenceVersion] = useState(block.assessmentVersion ?? 1);
  useEffect(() => { setReferenceId(block.assessmentRef ?? ""); setReferenceVersion(block.assessmentVersion ?? 1); }, [block.assessmentRef, block.assessmentVersion]);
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
    <label>Published assessment ID<input value={referenceId} onChange={event => setReferenceId(event.target.value)} placeholder="assessment-id"/></label>
    <label>Revision<input type="number" min={1} value={referenceVersion} onChange={event => setReferenceVersion(Math.max(1, Number(event.target.value) || 1))}/></label>
    <button type="button" disabled={!referenceId.trim()} onClick={() => { onChange?.({ ...block, type: "assessmentActivity", assessmentRef: referenceId.trim(), assessmentVersion: referenceVersion, assessmentDocument: undefined, title: block.title || "Standalone assessment" }); setError("Linked to the selected published assessment revision."); }}>Use published assessment</button>
    <input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = ""; }}/>
    <button type="button" onClick={() => fileRef.current?.click()}>Choose assessment document</button>
    <p role="status">{error}</p>
  </div>;
  const permissions: EmbedPermissions = { allowInteraction: true, allowAssistance: false };
  if (!documentValue && !block.assessmentRef) return <p className="source-missing">This course revision does not include its referenced assessment artifact.</p>;
  return <NativeApplicationEmbed applicationId="assessment" responsiveContent title={block.title || "Course assessment"} maxWidth={1100} height={650} config={{ applicationLayout: "responsive", ...(documentValue ? { assessmentDocument: documentValue } : {}), ...(block.assessmentRef ? { assessmentRef: block.assessmentRef, assessmentVersion: block.assessmentVersion } : {}) }} permissions={permissions} onComplete={result => {
    const value = result && typeof result === "object" ? result as { scorePercentage?: unknown } : {};
    const score = typeof value.scorePercentage === "number" ? value.scorePercentage : null;
    onSubmissionChange(activityId, true);
    onProgressChange(activityId, { submitted: true, inProgress: false, timed: false, passed: score === null || score >= passingScore });
  }}/>;
}
