"use client";

import { useRef, useState } from "react";
import { Check, Copy, Download, Upload } from "lucide-react";
import { NotebookMarkdownPreview } from "./NotebookMarkdownPreview";
import "./studentUtilities.css";
import "./markdownEditorRefinements.css";

const SAMPLE_MD = `# Study Notes
- **Key concept:** Conservation of energy
- Formula: \`E = mc^2\`

1. Review lecture slides
2. Complete practice problems`;

export function MarkdownEditorUtility() {
  const [md, setMd] = useState(SAMPLE_MD);
  const [copied, setCopied] = useState(false);
  const [filename, setFilename] = useState("notes.md");
  const [importError, setImportError] = useState("");
  const [beforeImport, setBeforeImport] = useState<{ md: string; filename: string } | null>(null);
  const [activePane, setActivePane] = useState<"edit" | "preview">("edit");
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const editRevision = useRef(0);
  const updateMd = (value: string) => { editRevision.current++; setMd(value); setBeforeImport(null); };

  const words = md.trim() ? md.trim().split(/\s+/).length : 0;

  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { setCopied(false); }
  };

  const downloadMd = () => {
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const revision = ++editRevision.current;
    if (file.size > 1024 * 1024) { setImportError("Choose a Markdown file under 1 MiB."); return; }
    try { const content = await file.text(); if (editRevision.current !== revision) return; setBeforeImport({ md, filename }); setMd(content); setFilename(file.name.replace(/\.(md|markdown|txt)$/i, "") + ".md"); setImportError(""); }
    catch { if (editRevision.current === revision) setImportError("Could not read this file."); }
  };

  const insertMarkdown = (prefix: string, suffix = "", placeholder = "text") => {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = md.slice(start, end);
    const inserted = `${prefix}${selected || placeholder}${suffix}`;
    const next = `${md.slice(0, start)}${inserted}${md.slice(end)}`;
    updateMd(next);
    window.requestAnimationFrame(() => {
      editor.focus();
      const selectionStart = start + prefix.length;
      const selectionEnd = selected ? selectionStart + selected.length : selectionStart + placeholder.length;
      editor.setSelectionRange(selectionStart, selectionEnd);
    });
  };

  return (
    <div className="utility-chemistry markdown-editor">
      <div className="utility-row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <small>{words} words · {md.length} chars</small>
        <div className="utility-row-actions">
          <label className="utility-chip"><Upload size={13}/> Import <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={event => { void importFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
          <button type="button" className="utility-chip" disabled={!beforeImport} onClick={() => { if (beforeImport) { updateMd(beforeImport.md); setFilename(beforeImport.filename); } }}>Undo import</button>
          <button type="button" className="utility-chip" onClick={() => void copyMd()}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="utility-primary-button" style={{ minHeight: 32, padding: "0.3rem 0.7rem" }} onClick={downloadMd}>
            <Download size={13} /> Export .md
          </button>
        </div>
      </div>
      {importError && <p role="alert">{importError}</p>}

      <div className="markdown-editor-view-switch" role="group" aria-label="Markdown pane">
        <button type="button" aria-pressed={activePane === "edit"} onClick={() => setActivePane("edit")}>Edit</button>
        <button type="button" aria-pressed={activePane === "preview"} onClick={() => setActivePane("preview")}>Preview</button>
      </div>

      <div className="markdown-editor-workspace">
        <div className={`markdown-editor-source${activePane === "edit" ? " is-active" : ""}`}>
        <div className="markdown-editor-tools" role="toolbar" aria-label="Insert Markdown formatting">
          <button type="button" aria-keyshortcuts="Control+B Meta+B" title="Ctrl/⌘ + B" onClick={() => insertMarkdown("**", "**")}>Bold</button><button type="button" aria-keyshortcuts="Control+I Meta+I" title="Ctrl/⌘ + I" onClick={() => insertMarkdown("*", "*")}>Italic</button><button type="button" onClick={() => insertMarkdown("`", "`", "code")}>Code</button><button type="button" aria-keyshortcuts="Control+K Meta+K" title="Ctrl/⌘ + K" onClick={() => insertMarkdown("[", "](https://)", "link text")}>Link</button><button type="button" onClick={() => insertMarkdown("- ", "", "List item")}>List</button>
        </div>
        <textarea
          ref={editorRef}
          aria-label="Markdown input"
          rows={12}
          value={md}
          onChange={(e) => updateMd(e.target.value)}
          onKeyDown={e => {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return;
            const key = e.key.toLowerCase();
            if (key !== "b" && key !== "i" && key !== "k") return;
            e.preventDefault();
            if (key === "b") insertMarkdown("**", "**");
            else if (key === "i") insertMarkdown("*", "*");
            else insertMarkdown("[", "](https://)", "link text");
          }}
          className="markdown-editor-textarea"
        />
        </div>
        <div
          aria-label="Markdown preview"
          className={`markdown-editor-preview${activePane === "preview" ? " is-active" : ""}`}
        >
          <NotebookMarkdownPreview source={md} className="markdown-editor-rendered" />
        </div>
      </div>
    </div>
  );
}
