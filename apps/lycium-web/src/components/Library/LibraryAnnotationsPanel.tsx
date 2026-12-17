"use client";

import { useEffect, useState } from "react";
import { BookMarked, Copy, Download, Highlighter, Layers, Plus, Trash2 } from "lucide-react";
import type { AnnotationColor, LibraryAnnotation } from "./libraryAnnotations";

const COLORS: AnnotationColor[] = ["yellow", "green", "blue", "pink"];

export function LibraryAnnotationsPanel({
  annotations,
  currentSectionId,
  currentPageNumber,
  publicationTitle,
  onAdd,
  onUpdateNote,
  onUpdateColor,
  onRemove,
  onNavigate,
}: {
  annotations: LibraryAnnotation[];
  currentSectionId: string;
  currentPageNumber?: number;
  publicationTitle: string;
  onAdd: (input: { sectionId: string; pageNumber?: number; pageTextOffset?: number; quote: string; note: string; color: AnnotationColor }) => void;
  onUpdateNote: (id: string, note: string) => void;
  onUpdateColor: (id: string, color: AnnotationColor) => void;
  onRemove: (id: string) => void;
  onNavigate: (ann: LibraryAnnotation) => void;
}) {
  const [noteDraft, setNoteDraft] = useState("");
  const [color, setColor] = useState<AnnotationColor>("yellow");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ quote: string; pageNumber?: number; pageTextOffset?: number } | null>(null);
  const [filter, setFilter] = useState("");
  const [colorFilter, setColorFilter] = useState<AnnotationColor | "all">("all");
  const matchingAnnotations = annotations.filter(ann =>
    (colorFilter === "all" || ann.color === colorFilter) &&
    `${ann.quote} ${ann.note}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const exportNotes = () => {
    const markdown = [`# ${publicationTitle} — Highlights and notes`, ...annotations.map(ann => [
      `## ${ann.pageNumber ? `Page ${ann.pageNumber}` : ann.sectionId}`,
      ...ann.quote.split("\n").map(line => `> ${line}`),
      ...(ann.note ? [ann.note] : []),
      `Highlight: ${ann.color} · ${ann.createdAt.slice(0, 10)}`,
    ].join("\n\n"))].join("\n\n");
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${publicationTitle.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "library"}-notes.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  useEffect(() => {
    const capture = () => {
      const selected = window.getSelection();
      const quote = selected?.toString().trim();
      const anchor = selected?.anchorNode;
      const element = anchor instanceof Element ? anchor : anchor?.parentElement;
      if (!quote || !element?.closest(".library-pdf-text-layer, .library-content-column")) return;
      const page = Number(element.closest<HTMLElement>("[data-pdf-page]")?.dataset.pdfPage);
      const layer = element.closest(".library-pdf-text-layer");
      let pageTextOffset: number | undefined;
      const range = selected?.rangeCount ? selected.getRangeAt(0) : null;
      if (layer && range && layer.contains(range.startContainer) && layer.contains(range.endContainer)) {
        const walker = layer.ownerDocument.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
        let text = "";
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const value = node.textContent ?? "";
          if (!value) continue;
          if (text) text += " ";
          if (node === range.startContainer) { pageTextOffset = text.length + range.startOffset; break; }
          text += value;
        }
      }
      setSelection({ quote, pageNumber: Number.isInteger(page) && page > 0 ? page : currentPageNumber, pageTextOffset });
    };
    document.addEventListener("selectionchange", capture);
    return () => document.removeEventListener("selectionchange", capture);
  }, [currentPageNumber]);

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const quote = selection?.quote || `Section ${currentSectionId}${currentPageNumber ? ` (p. ${currentPageNumber})` : ""}`;
    onAdd({
      sectionId: currentSectionId,
      pageNumber: selection?.pageNumber ?? currentPageNumber,
      pageTextOffset: selection?.pageTextOffset,
      quote,
      note: noteDraft.trim(),
      color,
    });
    setNoteDraft("");
    setSelection(null);
  };

  const copyHandoff = async (ann: LibraryAnnotation, kind: "notebook" | "flashcard") => {
    const provenance = `${publicationTitle}${ann.pageNumber ? `, p. ${ann.pageNumber}` : ""}`;
    const text =
      kind === "notebook"
        ? `> ${ann.quote}\n\n${ann.note ? `${ann.note}\n\n` : ""}Source: ${provenance}`
        : `Q: ${ann.note || ann.quote}\nA: ${ann.quote}\nSource: ${provenance}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(`${ann.id}-${kind}`);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* Clipboard optional. */
    }
  };

  return (
    <div className="library-annotations-panel">
      <h2>
        <Highlighter size={14} /> Highlights & Notes ({annotations.length})
      </h2>
      {annotations.length > 0 && <button type="button" className="library-secondary-btn" onClick={exportNotes}><Download size={14}/> Export notes</button>}
      <form className="library-annotation-form" onSubmit={handleCreate}>
        {selection && <div className="library-annotation-selection"><span>Selected: “{selection.quote.slice(0, 180)}{selection.quote.length > 180 ? "…" : ""}”</span><button type="button" onClick={() => setSelection(null)}>Clear</button></div>}
        <textarea
          rows={2}
          placeholder="Add a note (select text first to highlight)…"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
        />
        <div className="library-annotation-form-row">
          <div className="library-annotation-colors" role="group" aria-label="Highlight color">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`library-color-dot is-${c}`}
                aria-label={`${c} highlight`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          <button type="submit" className="library-primary-btn">
            <Plus size={13} /> Save
          </button>
        </div>
      </form>

      {annotations.length > 0 && <input type="search" aria-label="Search highlights and notes" placeholder="Search highlights and notes" value={filter} onChange={event => setFilter(event.target.value)} />}
      {annotations.length > 0 && <label className="library-annotation-filter">Highlight color
        <select value={colorFilter} onChange={event => setColorFilter(event.target.value as AnnotationColor | "all")}>
          <option value="all">All colors</option>
          {COLORS.map(c => <option key={c} value={c}>{c[0]!.toUpperCase() + c.slice(1)}</option>)}
        </select>
      </label>}
      {annotations.length === 0 ? (
        <p className="library-panel-empty">No highlights or notes yet for this edition.</p>
      ) : (
        <ul className="library-annotations-list">
          {matchingAnnotations.map((ann) => (
            <li key={ann.id} className={`library-annotation-card is-${ann.color}`}>
              <button type="button" className="library-annotation-quote" onClick={() => onNavigate(ann)}>
                “{ann.quote}”
              </button>
              <input
                aria-label="Edit note"
                value={ann.note}
                placeholder="Add note…"
                onChange={(e) => onUpdateNote(ann.id, e.target.value)}
              />
              <div className="library-annotation-actions">
                <div className="library-annotation-colors" role="group" aria-label="Change highlight color">
                  {COLORS.map(c => <button key={c} type="button" className={`library-color-dot is-${c}`} aria-label={`Change to ${c} highlight`} aria-pressed={ann.color === c} onClick={() => onUpdateColor(ann.id, c)} />)}
                </div>
                <button type="button" title="Copy for Notebook" onClick={() => void copyHandoff(ann, "notebook")}>
                  <BookMarked size={12} /> {copiedId === `${ann.id}-notebook` ? "Copied" : "Notebook"}
                </button>
                <button type="button" title="Copy as Flashcard" onClick={() => void copyHandoff(ann, "flashcard")}>
                  <Layers size={12} /> {copiedId === `${ann.id}-flashcard` ? "Copied" : "Flashcard"}
                </button>
                <button type="button" title="Copy quote" onClick={() => void copyHandoff(ann, "notebook")}>
                  <Copy size={12} />
                </button>
                <button type="button" aria-label="Delete annotation" onClick={() => onRemove(ann.id)}>
                  <Trash2 size={12} />
                </button>
              </div>
            </li>
          ))}
          {!matchingAnnotations.length && <li>No matching highlights or notes.</li>}
        </ul>
      )}
    </div>
  );
}
