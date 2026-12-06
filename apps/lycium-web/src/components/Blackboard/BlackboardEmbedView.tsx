"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBlackboardDocument, parseBlackboard, type BlackboardDocument } from "./blackboardModel";
import BlackboardObjectView from "./BlackboardObjectView";
import "./blackboardEmbed.css";

export default function BlackboardEmbedView({ value, transitionId }: { value: unknown; transitionId?: string }) {
  const document = useMemo<BlackboardDocument>(() => {
    try { return parseBlackboard(value); }
    catch { return createBlackboardDocument("Invalid Blackboard state"); }
  }, [value]);
  const previousIds = useRef<Set<string>>(new Set());
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const nextIds = new Set(document.objects.map(object => object.id));
    if (transitionId) setRevealed(new Set([...nextIds].filter(id => !previousIds.current.has(id))));
    previousIds.current = nextIds;
    if (!transitionId) return;
    const timer = window.setTimeout(() => setRevealed(new Set()), 900);
    return () => window.clearTimeout(timer);
  }, [document, transitionId]);

  const background = document.settings.background === "blackboard" ? "#111827" : "#ffffff";
  return <main className="blackboard-embed-reader" data-theme={document.settings.background === "blackboard" ? "dark" : "light"}>
    <svg viewBox="-40 -40 1360 900" role="img" aria-label={document.title}>
      <defs><marker id="bb-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="context-stroke"/></marker><marker id="bb-arrow-start" markerWidth="10" markerHeight="10" refX="0" refY="3" orient="auto-start-reverse"><path d="M8 0L0 3L8 6Z" fill="context-stroke"/></marker></defs>
      <rect x="-40" y="-40" width="1360" height="900" fill={background}/>
      {[...document.objects].sort((a, b) => a.layer - b.layer).map(object => <g key={object.id} transform={`translate(${object.x} ${object.y}) rotate(${object.rotation} ${object.width / 2} ${object.height / 2})`} className={revealed.has(object.id) ? object.type === "stroke" ? "blackboard-transition-stroke" : "blackboard-transition-object" : undefined}>
        <BlackboardObjectView object={{ ...object, x: 0, y: 0 }} reveal={revealed.has(object.id) && object.type === "stroke"} asset={document.assets.find(asset => asset.id === ("assetId" in object ? object.assetId : ""))}/>
      </g>)}
    </svg>
  </main>;
}
