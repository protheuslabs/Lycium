"use client";

import { useState } from "react";
import { WandSparkles } from "lucide-react";

export default function ArtifactAuthoringPanel({ artifact, busy, authenticated, onGenerate }: { artifact: "presentation" | "assessment"; busy?: boolean; authenticated: boolean; onGenerate: (request: string) => void }) {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState("");
  return <section className="artifact-authoring-panel">
    {!open ? <><button type="button" disabled={!authenticated} title={authenticated ? undefined : "Sign in to use AI authoring"} onClick={() => setOpen(true)}><WandSparkles size={16}/> Generate {artifact} with AI</button>{!authenticated && <small>Sign in to use AI authoring. Local editing remains available.</small>}</> : <form onSubmit={event => { event.preventDefault(); if (authenticated && request.trim() && !busy) onGenerate(request.trim()); }}>
      <label htmlFor={`author-${artifact}-request`}>Describe the {artifact} you want</label>
      <textarea id={`author-${artifact}-request`} value={request} maxLength={6000} rows={3} placeholder="Include the audience, learning goals, and intended use." onChange={event => setRequest(event.target.value)}/>
      {!authenticated && <small>Sign in to use AI authoring. Local editing remains available.</small>}
      <div><button type="button" onClick={() => setOpen(false)} disabled={busy}>Cancel</button><button type="submit" disabled={!authenticated || busy || request.trim().length < 8}>{busy ? "Generating…" : `Generate ${artifact}`}</button></div>
    </form>}
  </section>;
}
