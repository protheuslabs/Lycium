export type Snippet = { id: string; shortcut: string; title: string; body: string; importedFromShortcut?: string };

export function uniqueSnippetShortcut(value: string, snippets: Snippet[], editingId?: string) {
  const base = value.trim() || ";snippet";
  const used = new Set(snippets.filter(item => item.id !== editingId).map(item => item.shortcut.toLowerCase()));
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${base}${suffix++}`;
  return candidate;
}

export function importSnippetLibrary(text: string, existing: Snippet[], makeId: () => string): { snippets: Snippet[]; added: number } {
  const input: unknown = JSON.parse(text);
  if (!Array.isArray(input) || input.length > 1000) throw new Error("Choose a Lycium JSON library with at most 1,000 snippets.");
  const normalized = input.map((value: unknown) => {
    if (!value || typeof value !== "object") throw new Error("Every snippet needs a shortcut, title and body.");
    const { shortcut, title, body } = value as Partial<Snippet>;
    if (typeof shortcut !== "string" || typeof title !== "string" || typeof body !== "string" ||
      !shortcut.trim() || !title.trim() || !body.trim()) throw new Error("Every snippet needs a shortcut, title and body.");
    return { shortcut: shortcut.trim(), title: title.trim(), body };
  });
  const snippets = [...existing];
  for (const value of normalized) {
    const existingShortcut = value.shortcut.toLowerCase();
    if (snippets.some(item => (item.shortcut.toLowerCase() === existingShortcut || item.importedFromShortcut?.toLowerCase() === existingShortcut)
      && item.title === value.title && item.body === value.body)) continue;
    const shortcut = uniqueSnippetShortcut(value.shortcut, snippets);
    snippets.push({ ...value, shortcut, ...(shortcut.toLowerCase() !== existingShortcut ? { importedFromShortcut: value.shortcut } : {}), id: makeId() });
  }
  return { snippets, added: snippets.length - existing.length };
}
