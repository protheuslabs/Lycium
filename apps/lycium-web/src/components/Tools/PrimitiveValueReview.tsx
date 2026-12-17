"use client";

import { useState } from "react";
import { PRIMITIVE_ASSESSMENTS, primitiveSummary } from "../../runtime/primitiveValueCatalog";
import { PRIMITIVE_CATEGORIES } from "../../runtime/primitiveValue";
import { TOOL_REGISTRY } from "./toolRegistry";

type Sort = "realized" | "potential" | "gap" | "consumers" | "local";

export default function PrimitiveValueReview() {
  const [sort, setSort] = useState<Sort>("realized");
  const summaries = PRIMITIVE_ASSESSMENTS.filter(item => TOOL_REGISTRY.some(tool => tool.id === item.toolId)).map(item => primitiveSummary(item.toolId)!).sort((a, b) => {
    const value = (item: typeof a) => sort === "consumers"
      ? item.assessment.capabilities.filter(cap => cap.consumers.length > 1).length
      : sort === "local"
        ? item.assessment.capabilities.filter(cap => cap.state === "implemented locally").length
        : item[sort];
    return value(b) - value(a) || a.assessment.toolId.localeCompare(b.assessment.toolId);
  });
  const categories = new Set(summaries.flatMap(item => item.assessment.capabilities.map(cap => cap.category)));
  return <details className="tools-publication-review">
    <summary>Primitive Value review ({summaries.length} of {TOOL_REGISTRY.length} assessed)</summary>
    <p>Strategic estimates are independent of maturity, quality, demand and publication eligibility. Potential scores are projections.</p>
    <label>Sort by <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
      <option value="realized">Realized value</option><option value="potential">Potential value</option>
      <option value="gap">Largest gap</option><option value="consumers">Multiple consumers</option>
      <option value="local">Application-local capabilities</option>
    </select></label>
    <p>Categories without assessed evidence: {PRIMITIVE_CATEGORIES.filter(category => !categories.has(category)).join(", ") || "None"}.</p>
    <ul>{summaries.map(item => <li key={item.assessment.toolId}>
      <details><summary>{TOOL_REGISTRY.find(tool => tool.id === item.assessment.toolId)?.name ?? item.assessment.toolId} · {item.realizedLevel} {item.realized}/100 · potential {item.potentialLevel} {item.potential}/100</summary>
        <p>{item.assessment.rationale} Confidence {item.assessment.confidence} · {item.assessment.assessedAt}</p>
        <p>Opportunities {item.assessment.opportunities.join("; ")}</p>
        <p>Limits {item.assessment.limitations.join("; ")}</p>
        <ul>{item.assessment.capabilities.map(cap => <li key={cap.id}>
          <strong>{cap.id}</strong> · {cap.category} · {cap.origin} · {cap.state}
          <p>{cap.description}. {cap.portability}</p>
          {cap.paths.map(path => <code key={path} style={{ display: "block", overflowWrap: "anywhere" }}>{path}</code>)}
        </li>)}</ul>
      </details>
    </li>)}</ul>
    <details><summary>Unassessed applications</summary><p>{TOOL_REGISTRY.filter(tool => !summaries.some(item => item.assessment.toolId === tool.id)).map(tool => tool.name).join(", ")}</p></details>
  </details>;
}
