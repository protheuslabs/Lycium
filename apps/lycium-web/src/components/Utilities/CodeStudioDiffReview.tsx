"use client";

import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { MergeView } from "@codemirror/merge";

export function CodeStudioDiffReview({ before, after }: { before: string; after: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const merge = new MergeView({
      a: { doc: before, extensions: [EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping] },
      b: { doc: after, extensions: [EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping] },
      parent: host.current,
      orientation: "a-b",
      gutter: true,
      highlightChanges: true,
      collapseUnchanged: { margin: 2, minSize: 4 },
    });
    return () => merge.destroy();
  }, [before, after]);
  return <div className="cp-diff-editor" ref={host} />;
}
