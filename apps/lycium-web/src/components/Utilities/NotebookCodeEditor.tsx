"use client";

import { useEffect, useRef } from "react";
import { autocompletion, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { bracketMatching, defaultHighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import type { NotebookLanguage } from "./notebookModel";

type Props = {
  value: string;
  label: string;
  language: NotebookLanguage | "markdown";
  readOnly?: boolean;
  onChange: (value: string) => void;
  onRun?: () => void;
  onRunAndAdvance?: () => void;
  onRunAndInsert?: () => void;
};

const lyciumEditorTheme = EditorView.theme({
  "&": { color: "var(--lycium-color-text)", backgroundColor: "var(--lycium-color-surface-raised)", fontSize: ".88rem" },
  ".cm-content": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", minHeight: "1.6rem", padding: ".7rem 0" },
  ".cm-gutters": { backgroundColor: "var(--lycium-color-surface)", color: "var(--lycium-color-text-muted)", border: "0", borderRight: "1px solid var(--lycium-color-border)" },
  ".cm-activeLineGutter, .cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--lycium-color-accent) 8%, transparent)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--lycium-color-accent)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "color-mix(in srgb, var(--lycium-color-accent) 25%, transparent)" },
  "&.cm-focused": { outline: "2px solid color-mix(in srgb, var(--lycium-color-accent) 48%, transparent)", outlineOffset: "-2px" },
  ".cm-scroller": { overflow: "auto", lineHeight: "1.55" },
});

export function NotebookCodeEditor({ value, label, language, readOnly = false, onChange, onRun, onRunAndAdvance, onRunAndInsert }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacksRef = useRef({ onChange, onRun, onRunAndAdvance, onRunAndInsert });
  callbacksRef.current = { onChange, onRun, onRunAndAdvance, onRunAndInsert };

  useEffect(() => {
    if (!hostRef.current) return;
    const languageExtension = language === "python" ? python() : language === "javascript" ? javascript() : markdown();
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), drawSelection(), bracketMatching(), history(),
          search(), autocompletion(), syntaxHighlighting(defaultHighlightStyle, { fallback: true }), languageExtension,
          indentUnit.of("    "), EditorView.lineWrapping, lyciumEditorTheme,
          EditorView.contentAttributes.of({ "aria-label": label, spellcheck: "false", "aria-multiline": "true" }),
          EditorState.readOnly.of(readOnly),
          keymap.of([
            { key: "Mod-Enter", run: () => { callbacksRef.current.onRun?.(); return Boolean(callbacksRef.current.onRun); } },
            { key: "Shift-Enter", run: () => { callbacksRef.current.onRunAndAdvance?.(); return Boolean(callbacksRef.current.onRunAndAdvance); } },
            { key: "Alt-Enter", run: () => { callbacksRef.current.onRunAndInsert?.(); return Boolean(callbacksRef.current.onRunAndInsert); } },
            indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap, ...completionKeymap,
          ]),
          EditorView.updateListener.of(update => { if (update.docChanged) callbacksRef.current.onChange(update.state.doc.toString()); }),
        ],
      }),
    });
    viewRef.current = view;
    return () => { view.destroy(); viewRef.current = null; };
    // Changing language rebuilds only the editor view, while notebook state remains in the parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === value) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);

  return <div className="notebook-code-editor" ref={hostRef} />;
}
