export type DocumentHistory<T> = { past: T[]; present: T; future: T[] };

export function createHistory<T>(document: T): DocumentHistory<T> { return { past: [], present: document, future: [] }; }
export function commitHistory<T>(history: DocumentHistory<T>, document: T, limit = 100): DocumentHistory<T> { return { past:[...history.past,history.present].slice(-limit),present:document,future:[] }; }
export function undoHistory<T>(history: DocumentHistory<T>): DocumentHistory<T> { return history.past.length ? {past:history.past.slice(0,-1),present:history.past.at(-1)!,future:[history.present,...history.future]} : history; }
export function redoHistory<T>(history: DocumentHistory<T>, limit = 100): DocumentHistory<T> { return history.future.length ? {past:[...history.past,history.present].slice(-limit),present:history.future[0],future:history.future.slice(1)} : history; }
