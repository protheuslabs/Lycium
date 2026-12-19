"use client";

import React, { useEffect, useState } from "react";
import { buildPlaygroundExport } from "./playgroundExport";
import type { SandboxProject } from "./codePlaygroundHelpers";

type Output = { html: string; css: string; js: string; bundle: string; sourceMap: string | null };

/** Inspect the same transformed project used by portable export, never the editable source. */
export function CodeStudioCompiledSource({ project, onClose }: { project: SandboxProject; onClose: () => void }) {
  const [output, setOutput] = useState<Output | null>(null);
  const [tab, setTab] = useState<keyof Omit<Output, "sourceMap">>("html");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sourceMode, setSourceMode] = useState<"compiled" | "authored">("compiled");
  const [sourceId, setSourceId] = useState("");
  const authored = project.files.filter(file => !file.content.startsWith("data:"));
  const selected = authored.find(file => file.id === sourceId) ?? authored[0];
  const displayed = sourceMode === "authored" ? selected?.content ?? "" : output?.[tab] ?? "";
  useEffect(() => {
    let cancelled = false;
    setOutput(null); setError(""); setStatus("");
    void buildPlaygroundExport(project).then(({ html, compiled }) => {
      if (cancelled) return;
      setOutput({
        html: compiled.files.filter(f => f.lang === "html" && !f.content.startsWith("data:")).map(f => f.content).join("\n"),
        css: compiled.files.filter(f => f.lang === "css" && !f.content.startsWith("data:")).map(f => f.content).join("\n"),
        js: compiled.files.filter(f => f.lang === "js" && !f.content.startsWith("data:")).map(f => f.content).join("\n"),
        bundle: html, sourceMap: compiled.sourceMapBase64 ?? null,
      });
    }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Compilation failed."); });
    return () => { cancelled = true; };
  }, [project]);
  const copy = async () => {
    if (!output && sourceMode === "compiled") return;
    try { await navigator.clipboard.writeText(displayed); setStatus("Copied"); }
    catch { setStatus("Clipboard unavailable; select the source to copy."); }
  };
  const download = () => {
    if (!output && sourceMode === "compiled") return;
    const url = URL.createObjectURL(new Blob([displayed], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = sourceMode === "authored" ? selected?.name ?? "source.txt" : tab === "bundle" ? "index.html" : `compiled.${tab}`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const downloadMap = () => {
    if (!output?.sourceMap) return;
    const url = URL.createObjectURL(new Blob([atob(output.sourceMap)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "compiled.js.map"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="cs-compiled-source" aria-label="Compiled source">
    <header><strong>Compiled source</strong><button type="button" onClick={onClose}>Close</button></header>
    <p>Read-only inspection. Your editor files remain unchanged.</p>
    <div role="group" aria-label="Source representation">
      <button type="button" aria-pressed={sourceMode === "compiled"} onClick={() => setSourceMode("compiled")}>Compiled</button>
      <button type="button" aria-pressed={sourceMode === "authored"} onClick={() => setSourceMode("authored")}>Authored</button>
    </div>
    {sourceMode === "authored" ? <label>Source file <select value={selected?.id ?? ""} onChange={e => setSourceId(e.target.value)}>
      {authored.map(file => <option key={file.id} value={file.id}>{file.name}</option>)}
    </select></label> : <div role="group" aria-label="Compiled output format">
      {(["html", "css", "js", "bundle"] as const).map(t => <button type="button" key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === "bundle" ? "Browser document" : t.toUpperCase()}</button>)}
    </div>}
    {sourceMode === "compiled" && error ? <p role="alert">{error}</p> : output || sourceMode === "authored" ? <>
      <textarea aria-label="Compiled output" readOnly value={displayed} spellCheck={false} />
      <button type="button" onClick={() => void copy()}>Copy output</button>
      <button type="button" onClick={download}>Download output</button>
      {output?.sourceMap && sourceMode === "compiled" && <button type="button" onClick={downloadMap}>Download source map</button>}
    </> : <p role="status">Compiling…</p>}
    {status && <span role="status">{status}</span>}
  </section>;
}
