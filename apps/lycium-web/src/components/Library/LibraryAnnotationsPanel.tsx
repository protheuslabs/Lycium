"use client";

import { useState } from "react";
import { BookMarked, Copy, Highlighter, Layers, Plus, Trash2 } from "lucide-react";
import type { AnnotationColor, LibraryAnnotation } from "./libraryAnnotations";

const COLORS: AnnotationColor[] = ["yellow", "green", "blue", "pink"];

export function LibraryAnnotationsPanel({
  annotations,
  currentSectionId,
  currentPageNumber,
  publicationTitle,
  onAdd,
  onUpdateNote,
  onRemove,
  onNavigate,
}: {
  annotations: LibraryAnnotation[];
  currentSectionId: string;
  currentPageNumber?: number;
  publicationTitle: string;
  onAdd: (input: { sectionId: string; pageNumber?: number; quote: string; note: string; color: AnnotationColor }) => void;
  onUpdateNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  onNavigate: (ann: LibraryAnnotation) => void;
}) {
  const [noteDraft, setNoteDraft] = useState("");
  const [color, setColor] = useState<AnnotationColor>("yellow");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const selected = typeof window !== "undefined" ? window.getSelection()?.toString().trim() : "";
    const quote = selected || `Section ${currentSectionId}${currentPageNumber ? ` (p. ${currentPageNumber})` : ""}`;
    onAdd({
      sectionId: currentSectionId,
      pageNumber: currentPageNumber,
      quote,
      note: noteDraft.trim(),
      color,
    });
    setNoteDraft("");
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
      <form className="library-annotation-form" onSubmit={handleCreate}>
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

      {annotations.length === 0 ? (
        <p className="library-panel-empty">No highlights or notes yet for this edition.</p>
      ) : (
        <ul className="library-annotations-list">
          {annotations.map((ann) => (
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
        </ul>
      )}
    </div>
  );
}
