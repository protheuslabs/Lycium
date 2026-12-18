"use client";

import { useEffect, useRef, useState } from "react";
import { CodeStudioEditor } from "./CodeStudioEditor";
import { buildSandboxedSrcDoc, type SandboxProject } from "./codePlaygroundHelpers";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { preparePlaygroundProject } from "./playgroundPipeline";
import "./codePlayground.css";
import "./codeStudioPlayground.css";

/** Public examples use only the explicitly supplied URL fragment. No local projects are read. */
export function CodeStudioEmbed() {
  const [project, setProject] = useState<SandboxProject | null>(null);
  const [view, setView] = useState<"split" | "editor" | "results">("split");
  const [readOnly, setReadOnly] = useState(true);
  const [tab, setTab] = useState<"html" | "css" | "js">("html");
  const [srcDoc, setSrcDoc] = useState("");
  const [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const token = useRef("");
  useEffect(() => {
    token.current = crypto.randomUUID();
    try {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("view");
      if (requested === "editor" || requested === "results" || requested === "split") setView(requested);
      setReadOnly(params.get("readonly") !== "0");
      if (!window.location.hash.startsWith("#code=")) throw new Error("No shared example was supplied.");
      const encoded = window.location.hash.slice(6);
      if (encoded.length > 16000) throw new Error("This example exceeds the embed size limit.");
      const data = JSON.parse(decodeURIComponent(atob(encoded))) as { version?: number; project?: SandboxProject };
      const p = data.project;
      if (data.version !== 1 || !p || !Array.isArray(p.files) || !p.files.length || !Array.isArray(p.packages)
        || !p.files.every(f => typeof f.name === "string" && typeof f.content === "string" && ["html", "css", "js"].includes(f.lang))) throw new Error("Invalid shared example.");
      setProject({ ...p, id: crypto.randomUUID(), files: p.files.map(f => ({ ...f, id: crypto.randomUUID() })) });
    } catch (e) { setError(e instanceof Error ? e.message : "Invalid shared example."); }
  }, []);
  useEffect(() => {
    if (!project) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void preparePlaygroundProject(project).then(compileSandboxProject).then(compiled => {
        if (cancelled) return;
        const result = buildSandboxedSrcDoc(compiled, token.current);
        setSrcDoc(result.srcDoc); setError("");
      }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Build failed."); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [project]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.source !== "lycium-playground" || event.data.token !== token.current) return;
      if (event.data.level === "error") setError(String(event.data.text ?? "Runtime error").slice(0, 1000));
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  const file = project?.files.find(f => f.lang === tab && !f.content.startsWith("data:"));
  return <main className="cs-embed" aria-label="Code Studio example">
    {view !== "results" && project && <section className="cs-embed-editor">
      <nav aria-label="Example files">{(["html", "css", "js"] as const).map(lang => <button key={lang} type="button" aria-pressed={lang === tab} onClick={() => setTab(lang)}>{lang === "js" ? "JavaScript" : lang.toUpperCase()}</button>)}</nav>
      {file ? <CodeStudioEditor key={file.id} fileId={`embed:${project.id}:${file.id}`} name={file.name} value={file.content} readOnly={readOnly}
        fontSize={13} wordWrap editorTheme="dark" formatRequest={0}
        onChange={content => { if (!readOnly) setProject(p => p && ({ ...p, files: p.files.map(f => f.id === file.id ? { ...f, content } : f) })); }}
        onCursor={() => undefined} onRun={() => undefined} onFormatRequest={() => undefined} onFormatStatus={() => undefined}
        onDiagnostics={() => undefined} onOpenFile={() => false} onOpenSymbol={() => undefined}
        onLanguageQuery={async () => ({})} onLanguageAction={() => undefined} /> : <p>No source for this tab.</p>}
    </section>}
    {error && <div role="alert" className="cs-playground-error">{error}</div>}
    {view !== "editor" && srcDoc && <iframe ref={frame} title="Example result" sandbox="allow-scripts" srcDoc={srcDoc} />}
  </main>;
}
