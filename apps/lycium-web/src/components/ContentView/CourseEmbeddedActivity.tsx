"use client";

import { useState } from "react";
import AtomStudio from "../Atom/AtomStudio";
import { createAtomicDocument, parseAtomicDocument, type AtomicDocument } from "../Atom/atomicModel";
import PeriodicTable from "../PeriodicTable/PeriodicTable";
import ElementLookup from "../Utilities/ElementLookup";
import ScientificCalculator from "../Utilities/ScientificCalculator";
import type { ContentBlock } from "./contentViewTypes";

const toolLabels = {
  "atom-studio": "Atom Studio",
  "periodic-table": "Periodic Table",
  "element-lookup": "Element Lookup",
  "scientific-calculator": "Scientific Calculator",
} as const;

function atomDocument(value: unknown): AtomicDocument {
  try { return parseAtomicDocument(value); } catch { /* Use the editable carbon-12 starter below. */ }
  return createAtomicDocument(6, 6, 6);
}

export default function CourseEmbeddedActivity({ block, isEditMode, onChange }: {
  block: ContentBlock;
  isEditMode: boolean;
  onChange: (block: ContentBlock) => void;
}) {
  const toolId = block.toolId && block.toolId in toolLabels ? block.toolId : "atom-studio";
  const [counts, setCounts] = useState<AtomicDocument>(() => atomDocument(block.initialDocument));

  return <section className="course-embedded-activity" aria-label={`${toolLabels[toolId]} activity`}>
    <header className="course-embedded-activity-heading">
      <div><span>Interactive activity · {toolLabels[toolId]}</span><h3>{block.title ?? "Explore the tool"}</h3></div>
      {isEditMode && <label>Instrument <select aria-label="Activity instrument" value={toolId} onChange={event => onChange({ ...block, toolId: event.target.value as ContentBlock["toolId"] })}>{Object.entries(toolLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
    </header>
    {block.instructions && <p className="course-embedded-activity-instructions">{block.instructions}</p>}
    {toolId === "atom-studio" && <>
      <AtomStudio mode="guided-practice" initialDocument={atomDocument(block.initialDocument)} assistance={{ allowExamples: false, allowImportExport: false }} onChange={setCounts} />
      <p className="course-embedded-activity-feedback" aria-live="polite">Your atom: {counts.protons} protons, {counts.neutrons} neutrons, {counts.electrons} electrons. Mass number {counts.protons + counts.neutrons}; charge {counts.protons - counts.electrons}.</p>
    </>}
    {toolId === "periodic-table" && <PeriodicTable mode="explore" selection="single" defaultSelectedSymbols={[typeof block.initialDocument === "string" ? block.initialDocument : "C"]} />}
    {toolId === "element-lookup" && <ElementLookup initialInput={typeof block.initialDocument === "string" ? block.initialDocument : "C"} />}
    {toolId === "scientific-calculator" && <ScientificCalculator initialInput={typeof block.initialDocument === "string" ? block.initialDocument : "(0.7576 × 34.96885) + (0.2424 × 36.96590)"} />}
  </section>;
}
