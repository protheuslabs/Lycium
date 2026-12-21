"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleTabFocusMode } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html, autoCloseTags } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { bracketMatching, defaultHighlightStyle, foldGutter, foldKeymap, indentUnit, StreamLanguage, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { pug } from "@codemirror/legacy-modes/mode/pug";
import { stylus } from "@codemirror/legacy-modes/mode/stylus";
import { lintGutter, linter } from "@codemirror/lint";
import { expand as expandEmmet } from "@emmetio/expand-abbreviation";
import { search, searchKeymap } from "@codemirror/search";
import type { StudioLanguageQuery, StudioLanguageResult } from "./codeStudioTypeScriptService";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import { drawSelection, hoverTooltip, showTooltip, type Tooltip, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";

type Props = {
  fileId: string;
  name: string;
  syntaxName?: string;
  readOnly?: boolean;
  value: string;
  fontSize: number;
  wordWrap: boolean;
  indentSize?: number;
  editorTheme: "dark" | "light";
  selection?: { from: number; to: number; id: number };
  formatRequest: number;
  onChange: (value: string) => void;
  onCursor: (line: number, column: number) => void;
  onRun: () => void;
  onFormatRequest: () => void;
  onFormatStatus: (message: string) => void;
  onDiagnostics: (items: { line: number; message: string }[]) => void;
  onOpenFile: (name: string) => boolean;
  onOpenSymbol: (position: number) => void;
  onLanguageQuery: (kind: StudioLanguageQuery, position: number, completionIndex?: number) => Promise<StudioLanguageResult>;
  onLanguageAction: (kind: "references" | "rename" | "symbols" | "fixes" | "organizeImports", position: number) => void;
};

const editorStates = new Map<string, EditorState>();
const scrollPositions = new Map<string, { top: number; left: number }>();
const setSignatureTip = StateEffect.define<Tooltip | null>();
const signatureTip = StateField.define<Tooltip | null>({
  create: () => null,
  update(value, transaction) {
    if (transaction.docChanged || transaction.selection) value = null;
    for (const effect of transaction.effects) if (effect.is(setSignatureTip)) value = effect.value;
    return value;
  },
  provide: field => showTooltip.from(field),
});

const darkTheme = EditorView.theme({
  ".cm-studio-signature": { padding: "6px 10px", fontFamily: "ui-monospace, monospace", whiteSpace: "pre-wrap" },
  "&": { height: "100%", color: "#d4d4d4", backgroundColor: "#111111" },
  ".cm-content": { minHeight: "100%", padding: "12px 0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
  ".cm-gutters": { background: "#111111", color: "#525252", border: "none", borderRight: "1px solid #262626" },
  ".cm-activeLineGutter, .cm-activeLine": { background: "#191919" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#60a5fa" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "#264f78" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { overflow: "auto", lineHeight: "1.55" },
});
const lightTheme = EditorView.theme({
  ".cm-studio-signature": { padding: "6px 10px", fontFamily: "ui-monospace, monospace", whiteSpace: "pre-wrap" },
  "&": { height: "100%", color: "#24292f", backgroundColor: "#ffffff" },
  ".cm-content": { minHeight: "100%", padding: "12px 0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
  ".cm-gutters": { background: "#f6f8fa", color: "#8c959f", border: "none", borderRight: "1px solid #d8dee4" },
  ".cm-activeLineGutter, .cm-activeLine": { background: "#f3f6fa" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#0969da" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "#b6d7ff" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { overflow: "auto", lineHeight: "1.55" },
}, { dark: false });

export function CodeStudioEditor({ fileId, name, syntaxName, readOnly = false, value, fontSize, wordWrap, indentSize = 2, editorTheme, selection, formatRequest, onChange, onCursor, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [tabFocus, setTabFocus] = useState(false);
  const callbacks = useRef({ onChange, onCursor, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction });
  const wrapCompartment = useMemo(() => new Compartment(), []);
  const indentCompartment = useMemo(() => new Compartment(), []);
  const themeCompartment = useMemo(() => new Compartment(), []);
  callbacks.current = { onChange, onCursor, onRun, onFormatRequest, onFormatStatus, onDiagnostics, onOpenFile, onOpenSymbol, onLanguageQuery, onLanguageAction };
  const editorName = syntaxName ?? name;
  const language = useMemo(() => {
    const lowerName = editorName.toLowerCase();
    return lowerName.endsWith(".pug") ? StreamLanguage.define(pug) : lowerName.endsWith(".styl") ? StreamLanguage.define(stylus) : /\.(md|markdown)$/.test(lowerName) ? markdown() : lowerName.endsWith(".html") || lowerName.endsWith(".htm") ? html() : /\.(css|scss|sass|less)$/.test(lowerName) ? css() : javascript({ jsx: /\.[jt]sx$/.test(lowerName), typescript: /\.[cm]?tsx?$/.test(lowerName) });
  }, [editorName]);
  const emmetSyntax = /\.(css|scss|sass|less)$/.test(editorName.toLowerCase()) ? "css" : /\.html?$/.test(editorName.toLowerCase()) ? "html" : null;

  useEffect(() => {
    if (!hostRef.current) return;
    const cacheKey = `${fileId}:${editorName.split(".").at(-1)?.toLowerCase()}`;
    const savedState = editorStates.get(cacheKey);
    let signatureTimer: ReturnType<typeof setTimeout> | undefined;
    const initialState = savedState && savedState.doc.toString() === value ? savedState : EditorState.create({
      doc: value,
      extensions: [
        EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly),
        lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), foldGutter(), drawSelection(), bracketMatching(), closeBrackets(), history(),
        ...(/\.html?$/.test(editorName.toLowerCase()) ? [autoCloseTags] : []),
        lintGutter(), linter((view) => {
          const diagnostics: { from: number; to: number; severity: "error"; message: string }[] = [];
          syntaxTree(view.state).iterate({ enter: (node) => {
            if (node.type.isError) diagnostics.push({ from: node.from, to: Math.max(node.to, node.from + 1), severity: "error", message: "Unable to parse this syntax here." });
          } });
          callbacks.current.onDiagnostics(diagnostics.map((diagnostic) => ({ line: view.state.doc.lineAt(diagnostic.from).number, message: diagnostic.message })));
          return diagnostics;
        }, { delay: 350 }),
        search(), /\.[cm]?[jt]sx?$/.test(editorName) ? autocompletion({ override: [async context => {
          const word = context.matchBefore(/[\w$]*/);
          if (!word || (!context.explicit && word.from === word.to)) return null;
          try {
            const result = await callbacks.current.onLanguageQuery("completion", context.pos);
            return { from: word.from, options: result.completionItems?.map((item, index) => ({
              label: item.name, type: item.kind, detail: item.source,
              info: async () => {
                const details = (await callbacks.current.onLanguageQuery("completionDetails", context.pos, index)).completionDetails;
                if (!details) return null;
                const dom = document.createElement("div"); dom.textContent = [details.detail, details.documentation].filter(Boolean).join("\n"); return dom;
              },
              apply: (view: EditorView, _completion: unknown, from: number, to: number) => {
                const state = view.state;
                void callbacks.current.onLanguageQuery("completionDetails", context.pos, index).then(details => {
                  if (view.state !== state) return;
                  const edits = (details.completionDetails?.changes ?? []).map(edit => ({ from: edit.start, to: edit.start + edit.length, insert: edit.text }));
                  const insertion = { from, to, insert: item.insertText ?? item.name };
                  if (edits.some(edit => edit.from < to && edit.to > from || edit.from === from)) return;
                  view.dispatch({ changes: [...edits, insertion].sort((a, b) => a.from - b.from), userEvent: "input.complete" });
                }).catch(() => undefined);
              },
            })) ?? (result.completions ?? []).map(label => ({ label })) };
          } catch { return null; }
        }] }) : autocompletion(),
        ...(/\.[cm]?[jt]sx?$/.test(editorName) ? [hoverTooltip(async (_view, position) => {
          try {
            const info = await callbacks.current.onLanguageQuery("hover", position);
            const signature = await callbacks.current.onLanguageQuery("signature", position);
            const text = [info.hover, signature.signature].filter(Boolean).join("\n");
            if (!text) return null;
            return { pos: position, create: () => { const dom = document.createElement("div"); dom.style.whiteSpace = "pre-wrap"; dom.textContent = text; return { dom }; } };
          } catch { return null; }
        }), signatureTip, EditorView.updateListener.of(update => {
          if (!update.docChanged && !update.selectionSet) return;
          clearTimeout(signatureTimer);
          const view = update.view;
          const state = update.state;
          const position = state.selection.main.head;
          // Dispatch outside the update cycle and discard stale asynchronous answers.
          signatureTimer = setTimeout(() => { void callbacks.current.onLanguageQuery("signature", position).then(result => {
            if (view.state.doc !== state.doc || view.state.selection.main.head !== position || !view.dom.isConnected) return;
            const tip: Tooltip | null = result.signature ? { pos: position, above: true, create: () => {
              const dom = document.createElement("div"); dom.className = "cm-studio-signature";
              for (const part of result.signatureParts ?? [{ label: result.signature!, active: false }]) {
                const span = document.createElement(part.active ? "strong" : "span"); span.textContent = part.label; dom.appendChild(span);
              }
              return { dom };
            } } : null;
            view.dispatch({ effects: setSignatureTip.of(tip) });
          }).catch(() => undefined); }, 180);
        })] : []),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }), language,
        indentCompartment.of(indentUnit.of(" ".repeat(indentSize))), wrapCompartment.of(wordWrap ? EditorView.lineWrapping : []), themeCompartment.of(editorTheme === "light" ? lightTheme : darkTheme),
        EditorView.contentAttributes.of({ "aria-label": `Code editor ${name}`, spellcheck: "false" }),
        EditorView.domEventHandlers({ click: (event, view) => {
          if (!event.metaKey && !event.ctrlKey) return false;
          const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (position === null) return false;
          const line = view.state.doc.lineAt(position).text;
          const importPattern = /(?:from\s*|import\s*|require\s*\()\s*["']([^"']+)["']/g;
          for (const match of line.matchAll(importPattern)) {
            const start = (match.index ?? 0) + match[0].lastIndexOf(match[1]);
            if (position < start || position > start + match[1].length || !match[1].startsWith(".")) continue;
            const directory = name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "";
            const parts = `${directory}/${match[1]}`.split("/").filter(Boolean);
            const normalized: string[] = [];
            for (const part of parts) { if (part === "..") normalized.pop(); else if (part !== ".") normalized.push(part); }
            const path = normalized.join("/");
            const candidates = [path, ...[".js", ".jsx", ".ts", ".tsx", ".json"].map((extension) => `${path}${extension}`), ...["index.js", "index.jsx", "index.ts", "index.tsx"].map((file) => `${path}/${file}`)];
            return candidates.some((candidate) => callbacks.current.onOpenFile(candidate));
          }
          callbacks.current.onOpenSymbol(position);
          return true;
        } }),
        keymap.of([{ key: "Escape", run: view => { view.setTabFocusMode(true); setTabFocus(true); return false; } },
          { key: "Mod-m", run: view => { const handled = toggleTabFocusMode(view); setTabFocus(old => !old); return handled; } },
          { key: "Mod-Alt-o", run: view => { callbacks.current.onLanguageAction("organizeImports", view.state.selection.main.head); return true; } },
          { key: "Mod-Shift-a", run: view => { callbacks.current.onLanguageAction("fixes", view.state.selection.main.head); return true; } },
          { key: "F2", run: view => { callbacks.current.onLanguageAction("rename", view.state.selection.main.head); return true; } },
          { key: "Shift-F12", run: view => { callbacks.current.onLanguageAction("references", view.state.selection.main.head); return true; } },
          { key: "Mod-Enter", run: () => { callbacks.current.onRun(); return true; } }, { key: "Mod-Shift-f", run: () => { callbacks.current.onFormatRequest(); return true; } }, { key: "Tab", run: (view) => {
          if (!emmetSyntax) return (indentWithTab.run?.(view) ?? false);
          const cursor = view.state.selection.main.head;
          const line = view.state.doc.lineAt(cursor);
          const abbreviation = line.text.slice(0, cursor - line.from).match(/[\w.#>+*:[\]{}()$@!-]+$/)?.[0];
          if (!abbreviation) return (indentWithTab.run?.(view) ?? false);
          try {
            const expanded = expandEmmet(abbreviation, { syntax: emmetSyntax });
            if (!expanded || expanded === abbreviation) return (indentWithTab.run?.(view) ?? false);
            const from = cursor - abbreviation.length;
            view.dispatch({ changes: { from, to: cursor, insert: expanded }, selection: { anchor: from + expanded.length } });
            return true;
          } catch { return (indentWithTab.run?.(view) ?? false); }
        } }, ...closeBracketsKeymap, indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap, ...completionKeymap, ...foldKeymap]),
        EditorView.updateListener.of((update) => {
          editorStates.set(cacheKey, update.state);
          if (update.docChanged) callbacks.current.onChange(update.state.doc.toString());
          if (update.selectionSet) {
            const cursor = update.state.doc.lineAt(update.state.selection.main.head);
            callbacks.current.onCursor(cursor.number, update.state.selection.main.head - cursor.from + 1);
          }
        }),
      ],
    });
    const view = new EditorView({
      parent: hostRef.current,
      state: initialState,
    });
    viewRef.current = view;
    const savedScroll = scrollPositions.get(cacheKey);
    if (savedScroll) { view.scrollDOM.scrollTop = savedScroll.top; view.scrollDOM.scrollLeft = savedScroll.left; }
    return () => {
      clearTimeout(signatureTimer);
      editorStates.set(cacheKey, view.state);
      scrollPositions.set(cacheKey, { top: view.scrollDOM.scrollTop, left: view.scrollDOM.scrollLeft });
      view.destroy();
      viewRef.current = null;
    };
    // Keep each file's editor state and history when switching tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId, language, name, editorName, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== value) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !selection) return;
    const from = Math.min(selection.from, view.state.doc.length);
    const to = Math.min(selection.to, view.state.doc.length);
    view.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: "center" }) });
    view.focus();
  }, [selection]);

  useEffect(() => {
    if (!formatRequest) return;
    const view = viewRef.current;
    if (!view) return;
    let cancelled = false;
    void import("./codeStudioFormatting").then(({ formatCode }) => formatCode(
      view.state.doc.toString(),
      editorName,
      view.state.selection.main.head,
    )).then(({ formatted, cursorOffset }) => {
      if (cancelled) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted }, selection: { anchor: cursorOffset } });
      callbacks.current.onFormatStatus("Formatted");
    }).catch((error: unknown) => {
      if (!cancelled) callbacks.current.onFormatStatus(error instanceof Error ? error.message : "Could not format this file.");
    });
    return () => { cancelled = true; };
  }, [formatRequest, name]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: wrapCompartment.reconfigure(wordWrap ? EditorView.lineWrapping : []) });
  }, [wordWrap, wrapCompartment]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: themeCompartment.reconfigure(editorTheme === "light" ? lightTheme : darkTheme) });
  }, [editorTheme, themeCompartment]);

  useEffect(() => { viewRef.current?.dispatch({ effects: indentCompartment.reconfigure(indentUnit.of(" ".repeat(indentSize))) }); }, [indentSize, indentCompartment]);
  useEffect(() => { viewRef.current?.dom.style.setProperty("--cm-code-font-size", `${fontSize}px`); }, [fontSize]);
  return <div className="cp-codemirror-shell">
    <button type="button" className="cp-editor-tab-mode" aria-pressed={tabFocus} title="Toggle Tab between indentation and moving focus. Escape enables focus navigation." onClick={() => {
      const next = !tabFocus; viewRef.current?.setTabFocusMode(next); setTabFocus(next);
    }}>Tab: {tabFocus ? "Move focus" : "Indent"}</button>
    <div className="cp-codemirror" ref={hostRef} style={{ fontSize }} />
  </div>;
}
