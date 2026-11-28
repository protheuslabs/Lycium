"use client";

import type { KeyboardEvent, RefObject } from "react";

const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable='true'], math-field";

export function workspaceKeyHandler(actions: { undo?: () => void; redo?: () => void; remove?: () => void; cancel?: () => void; shortcuts?: Record<string, () => void> }) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).matches(EDITABLE_SELECTOR)) return;
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === "z") { event.preventDefault(); event.shiftKey ? actions.redo?.() : actions.undo?.(); return; }
    if (event.key === "Delete" || event.key === "Backspace") { if (actions.remove) event.preventDefault(); actions.remove?.(); return; }
    if (event.key === "Escape") { actions.cancel?.(); return; }
    actions.shortcuts?.[key]?.();
  };
}

export function focusWorkspace(ref: RefObject<HTMLElement | null>) {
  ref.current?.focus({ preventScroll: true });
}
