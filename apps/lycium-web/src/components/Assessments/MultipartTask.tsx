"use client";

import { useState } from "react";
import { gradeMultipart, type MultipartDefinition, type MultipartPart, type MultipartGrade } from "./multipartGrading";

export function MultipartEditor({ value, onChange }: { value: MultipartDefinition; onChange: (value: MultipartDefinition) => void }) {
  const update = (index: number, patch: Partial<MultipartPart>) => onChange({ parts: value.parts.map((part, i) => i === index ? { ...part, ...patch } : part) });
  const add = () => {
    let index = 1;
    while (value.parts.some(part => part.id === `part-${index}`)) index++;
    onChange({ parts: [...value.parts, { id: `part-${index}`, prompt: "Enter the answer.", weight: 1,
      interaction: { type: "numeric", answer: 0, tolerance: 0 }, feedback: "Explain the calculation." }] });
  };
  return <div className="assessment-multipart-editor">
    {value.parts.map((part, index) => <fieldset key={part.id}>
      <legend>Part {index + 1}</legend>
      <label>Prompt<input value={part.prompt} onChange={event => update(index, { prompt: event.target.value })}/></label>
      <label>Points<input type="number" min={0.01} step="any" value={part.weight} onChange={event => update(index, { weight: Number(event.target.value) })}/></label>
      <label>Response type<select value={part.interaction.type} onChange={event => update(index, { interaction: event.target.value === "numeric"
        ? { type: "numeric", answer: 0, tolerance: 0 } : { type: "choice", options: ["First option", "Second option"], answer: 0 }, carriedForward: undefined })}>
        <option value="numeric">Numeric</option><option value="choice">Single choice</option>
      </select></label>
      {part.interaction.type === "numeric" ? <>
        <label>Expected answer<input type="number" step="any" value={part.interaction.answer} onChange={event => update(index, { interaction: { ...part.interaction, type: "numeric", answer: Number(event.target.value), tolerance: part.interaction.type === "numeric" ? part.interaction.tolerance : 0 } })}/></label>
        <label>Tolerance<input type="number" min={0} step="any" value={part.interaction.tolerance} onChange={event => { if (part.interaction.type === "numeric") update(index, { interaction: { ...part.interaction, tolerance: Number(event.target.value) } }); }}/></label>
      </> : <>
        <label>Options, one per line<textarea value={part.interaction.options.join("\n")} onChange={event => { if (part.interaction.type === "choice") update(index, { interaction: { ...part.interaction, options: event.target.value.split("\n") } }); }}/></label>
        <label>Correct option number<input type="number" min={1} value={part.interaction.answer + 1} onChange={event => { if (part.interaction.type === "choice") update(index, { interaction: { ...part.interaction, answer: Number(event.target.value) - 1 } }); }}/></label>
      </>}
      <label>Feedback<input value={part.feedback} onChange={event => update(index, { feedback: event.target.value })}/></label>
      {index > 0 && <>
        <label>Show when<select value={part.when ? `${part.when.partId}:${part.when.outcome}` : ""} onChange={event => {
          const [partId, outcome] = event.target.value.split(":");
          update(index, { when: partId ? { partId, outcome: outcome as "correct" | "incorrect" } : undefined });
        }}><option value="">Always</option>{value.parts.slice(0, index).flatMap((previous, i) => ["correct", "incorrect"].map(outcome =>
          <option key={`${previous.id}:${outcome}`} value={`${previous.id}:${outcome}`}>Part {i + 1} is {outcome}</option>))}</select></label>
        {part.interaction.type === "numeric" && <>
          <label>Carried-forward source<select value={part.carriedForward?.partId ?? ""} onChange={event => update(index, { carriedForward: event.target.value
            ? { partId: event.target.value, operation: "multiply", operand: 2, credit: Math.min(1, part.weight / 2) } : undefined })}>
            <option value="">None</option>{value.parts.slice(0, index).filter(previous => previous.interaction.type === "numeric").map(previous =>
              <option key={previous.id} value={previous.id}>{previous.id}</option>)}
          </select></label>
          {part.carriedForward && <>
            <label>Operation<select value={part.carriedForward.operation} onChange={event => update(index, { carriedForward: { ...part.carriedForward!, operation: event.target.value as NonNullable<MultipartPart["carriedForward"]>["operation"] } })}>
              {["add", "subtract", "multiply", "divide"].map(operation => <option key={operation}>{operation}</option>)}
            </select></label>
            <label>Operand<input type="number" step="any" value={part.carriedForward.operand} onChange={event => update(index, { carriedForward: { ...part.carriedForward!, operand: Number(event.target.value) } })}/></label>
            <label>Method credit<input type="number" step="any" value={part.carriedForward.credit} onChange={event => update(index, { carriedForward: { ...part.carriedForward!, credit: Number(event.target.value) } })}/></label>
          </>}
        </>}
      </>}
      <button type="button" disabled={value.parts.length <= 2 || value.parts.some(other => other.when?.partId === part.id || other.carriedForward?.partId === part.id)} onClick={() => {
        if (value.parts.some(other => other.when?.partId === part.id || other.carriedForward?.partId === part.id)) return;
        onChange({ parts: value.parts.filter((_, i) => i !== index) });
      }}>Remove part</button>
    </fieldset>)}
    <button type="button" disabled={value.parts.length >= 30} onClick={add}>Add part</button>
  </div>;
}

export function MultipartPlayer({ definition, value, onChange, onGrade, graded }: {
  definition: MultipartDefinition; value: string; onChange: (value: string) => void; onGrade: (grade: MultipartGrade) => void; graded: boolean;
}) {
  const [error, setError] = useState("");
  let responses: Record<string, string> = {};
  try { responses = JSON.parse(value || "{}") as Record<string, string>; } catch { /* Ignore invalid saved responses. */ }
  const grade = gradeMultipart(definition, responses);
  return <div className="assessment-multipart-player">
    {definition.parts.map((part, index) => {
      const result = grade.parts[index]!;
      if (result.status === "skipped") return null;
      const change = (answer: string) => { setError(""); onChange(JSON.stringify({ ...responses, [part.id]: answer })); };
      return <fieldset key={part.id}>
        <legend>Part {index + 1} · {part.weight} points</legend><p>{part.prompt}</p>
        {part.interaction.type === "numeric" ? <label>Numeric answer<input value={responses[part.id] ?? ""} onChange={event => change(event.target.value)}/></label> :
          part.interaction.options.map((option, optionIndex) => <label key={option}><input type="radio" name={part.id} checked={responses[part.id] === String(optionIndex)} onChange={() => change(String(optionIndex))}/>{option}</label>)}
        {graded && <p role="status">{result.status} · {result.points}/{result.maxPoints} points. {result.feedback}</p>}
      </fieldset>;
    })}
    <button type="button" disabled={graded} onClick={() => { if (!grade.complete) { setError("Answer all visible parts before checking."); return; } onGrade(grade); }}>Check multipart answers</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
