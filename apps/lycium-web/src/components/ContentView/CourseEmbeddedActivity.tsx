"use client";

import { useState } from "react";
import { createAtomicDocument, EMPTY_ATOM, parseAtomicDocument, type AtomicDocument } from "../Atom/atomicModel";
import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import ElementLookup from "../Utilities/ElementLookup";
import ScientificCalculator from "../Utilities/ScientificCalculator";
import { resolveAtomAssistance } from "../Atom/atomConfig";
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
  const atomMode = block.assistance === "assessment" ? "assessment" : block.assistance === "independent" ? "independent" : "guided";
  const activityInitialDocument = block.initialDocument !== undefined
    ? atomDocument(block.initialDocument)
    : block.assistance === "assessment" ? EMPTY_ATOM : createAtomicDocument(6, 6, 6);
  const [counts, setCounts] = useState<AtomicDocument>(() => activityInitialDocument);
  const atomAssistance = resolveAtomAssistance(atomMode === "assessment" ? "assessment" : "embedded", atomMode === "guided" ? "guided" : "independent");
  const showAtomFeedback = atomAssistance.displayParticleCounts && atomAssistance.displayMassNumber && atomAssistance.displayCharge && atomAssistance.immediateFeedback;

  return <section className="course-embedded-activity" aria-label={`${toolLabels[toolId]} activity`}>
    <header className="course-embedded-activity-heading">
      <div><span>Interactive activity · {toolLabels[toolId]}</span><h3>{block.title ?? "Explore the tool"}</h3></div>
      {isEditMode && <div className="course-embedded-activity-editor-controls">
        <label>Instrument <select aria-label="Activity instrument" value={toolId} onChange={event => onChange({ ...block, toolId: event.target.value as ContentBlock["toolId"] })}>{Object.entries(toolLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {toolId === "atom-studio" && <label>Assistance <select aria-label="Activity assistance" value={block.assistance ?? "guided"} onChange={event => onChange({ ...block, assistance: event.target.value as ContentBlock["assistance"] })}><option value="guided">Guided</option><option value="independent">Independent</option><option value="assessment">Assessment</option></select></label>}
      </div>}
    </header>
    {block.instructions && <p className="course-embedded-activity-instructions">{block.instructions}</p>}
    {toolId === "atom-studio" && <>
      <NativeApplicationEmbed applicationId="atom-studio" title="Atom Studio activity" config={{ atomDocument: activityInitialDocument, atomMode }} permissions={{ allowInteraction: true, allowAssistance: atomMode === "guided" }} onStateChange={state => { try { setCounts(parseAtomicDocument(state)); } catch { /* Ignore invalid iframe state. */ } }} />
      {showAtomFeedback && <p className="course-embedded-activity-feedback" aria-live="polite">Your atom: {counts.protons} protons, {counts.neutrons} neutrons, {counts.electrons} electrons. Mass number {counts.protons + counts.neutrons}; charge {counts.protons - counts.electrons}.</p>}
    </>}
    {toolId === "periodic-table" && <NativeApplicationEmbed applicationId="periodic-table" title="Periodic Table activity" config={{ selectedSymbols: [typeof block.initialDocument === "string" ? block.initialDocument : "C"], initialTab: "properties" }} permissions={{ allowInteraction: true, allowAssistance: true }} />}
    {toolId === "element-lookup" && <ElementLookup initialInput={typeof block.initialDocument === "string" ? block.initialDocument : "C"} />}
    {toolId === "scientific-calculator" && <ScientificCalculator initialInput={typeof block.initialDocument === "string" ? block.initialDocument : "(0.7576 × 34.96885) + (0.2424 × 36.96590)"} />}
  </section>;
}
