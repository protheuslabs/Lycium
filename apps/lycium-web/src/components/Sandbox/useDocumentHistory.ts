"use client";

import { useState } from "react";
import { commitHistory, createHistory, redoHistory, undoHistory, type DocumentHistory } from "./documentHistory";

export function useDocumentHistory<T>(initial: T, options: { limit?: number; onChange?: (document: T) => void } = {}) {
  const { limit = 100, onChange } = options;
  const [state, setState] = useState<DocumentHistory<T>>(() => createHistory(initial));
  const publish = (next: DocumentHistory<T>) => { setState(next); onChange?.(next.present); };
  const commit = (document: T) => setState(current => {
    const next = commitHistory(current, document, limit);
    onChange?.(document); return next;
  });
  const undo = () => setState(current => {
    const next = undoHistory(current);
    if (next === current) return current;
    onChange?.(next.present); return next;
  });
  const redo = () => setState(current => {
    const next = redoHistory(current, limit);
    if (next === current) return current;
    onChange?.(next.present); return next;
  });
  const reset = (document: T, record = true) => record ? commit(document) : publish(createHistory(document));
  return { document: state.present, commit, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
