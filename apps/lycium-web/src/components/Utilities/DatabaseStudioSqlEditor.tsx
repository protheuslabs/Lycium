"use client";

import { useEffect, useRef, type RefObject } from "react";
import { autocompletion } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { PostgreSQL, StandardSQL, sql, type SQLDialect, type SQLNamespace } from "@codemirror/lang-sql";
import { bracketMatching, defaultHighlightStyle, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import { search, searchKeymap } from "@codemirror/search";
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";

type Props = {
  value: string;
  schema: SQLNamespace;
  dialect?: "postgresql" | "duckdb";
  onChange: (value: string) => void;
  onRun: (sql: string) => void;
  readSqlRef?: RefObject<(() => string) | null>;
};

const editorTheme = EditorView.theme({
  "&": { height: "100%", color: "var(--lycium-color-text)", backgroundColor: "var(--lycium-color-surface)" },
  ".cm-scroller": { overflow: "auto", fontFamily: "var(--lycium-font-mono, ui-monospace, monospace)" },
  ".cm-content": { minHeight: "260px", padding: "12px 0" },
  ".cm-gutters": { backgroundColor: "var(--lycium-color-surface-raised)", color: "var(--lycium-color-text-muted)", border: "0", borderRight: "1px solid var(--lycium-color-border)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--lycium-color-control-hover)" },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--lycium-color-accent) 5%, transparent)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--lycium-color-accent)" },
  "&.cm-focused": { outline: "none" },
});

export function DatabaseStudioSqlEditor({ value, schema, dialect = "postgresql", onChange, onRun, readSqlRef }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const schemaCompartment = useRef(new Compartment());
  const dialectRef = useRef<SQLDialect>(dialect === "postgresql" ? PostgreSQL : StandardSQL);
  dialectRef.current = dialect === "postgresql" ? PostgreSQL : StandardSQL;
  const lastExternalValue = useRef(value);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const runAtSelection = () => {
      const view = viewRef.current;
      if (!view) return false;
      const selection = view.state.selection.main;
      const selectedSql = selection.empty ? view.state.doc.toString() : view.state.sliceDoc(selection.from, selection.to);
      onRunRef.current(selectedSql);
      return true;
    };
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          bracketMatching(),
          indentOnInput(),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          search(),
          autocompletion({ activateOnTyping: true }),
          schemaCompartment.current.of(sql({ dialect: dialectRef.current, schema, upperCaseKeywords: true })),
          keymap.of([
            { key: "Mod-Enter", run: runAtSelection },
            { key: "Mod-Shift-Enter", run: runAtSelection },
            { key: "Mod-Home", run: (editor) => { editor.dispatch({ selection: { anchor: 0 } }); return true; } },
            { key: "Mod-End", run: (editor) => { editor.dispatch({ selection: { anchor: editor.state.doc.length } }); return true; } },
            { key: "Mod-/", run: toggleComment },
            indentWithTab,
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
          ]),
          editorTheme,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const nextValue = update.state.doc.toString();
              lastExternalValue.current = nextValue;
              onChangeRef.current(nextValue);
            }
          }),
        ],
      }),
      parent: host,
    });
    viewRef.current = view;
    if (readSqlRef) readSqlRef.current = () => view.state.doc.toString();
    return () => {
      viewRef.current = null;
      if (readSqlRef) readSqlRef.current = null;
      view.destroy();
    };
    // The editor is mounted once; external document and schema changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || lastExternalValue.current === value || view.state.doc.toString() === value) return;
    lastExternalValue.current = value;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: schemaCompartment.current.reconfigure(sql({ dialect: dialectRef.current, schema, upperCaseKeywords: true })),
    });
  }, [schema, dialect]);

  return <div ref={hostRef} className="database-studio-sql-editor" aria-label="PostgreSQL SQL editor" />;
}
