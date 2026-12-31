export type Snippet = { id: string; shortcut: string; title: string; body: string; importedFromShortcut?: string };

export function uniqueSnippetShortcut(value: string, snippets: Snippet[], editingId?: string) {
  const base = value.trim() || ";snippet";
  const used = new Set(snippets.filter(item => item.id !== editingId).map(item => item.shortcut.toLowerCase()));
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${base}${suffix++}`;
  return candidate;
}

export function restoreDeletedSnippet(existing: Snippet[], deletion: { snippet: Snippet; index: number }): Snippet[] {
  if (existing.some(item => item.id === deletion.snippet.id)) return existing;
  const snippet = deletion.snippet;
  const shortcut = uniqueSnippetShortcut(snippet.shortcut, existing);
  const origin = snippet.importedFromShortcut ?? snippet.shortcut;
  const restored = { ...snippet, shortcut, importedFromShortcut: shortcut.toLowerCase() !== origin.toLowerCase() ? origin : undefined };
  const result = [...existing];
  result.splice(Math.max(0, Math.min(deletion.index, result.length)), 0, restored);
  return result;
}

export function importSnippetLibrary(text: string, existing: Snippet[], makeId: () => string): { snippets: Snippet[]; added: number } {
  const input: unknown = JSON.parse(text);
  if (!Array.isArray(input) || input.length > 1000) throw new Error("Choose a Lycium JSON library with at most 1,000 snippets.");
  const normalized = input.map((value: unknown) => {
    if (!value || typeof value !== "object") throw new Error("Every snippet needs a shortcut, title and body.");
    const { shortcut, title, body } = value as Partial<Snippet>;
    if (typeof shortcut !== "string" || typeof title !== "string" || typeof body !== "string" ||
      !shortcut.trim() || !title.trim() || !body.trim()) throw new Error("Every snippet needs a shortcut, title and body.");
    const provenance = (value as Partial<Snippet>).importedFromShortcut;
    if (provenance !== undefined && (typeof provenance !== "string" || !provenance.trim())) throw new Error("Invalid snippet shortcut provenance.");
    return { shortcut: shortcut.trim(), title: title.trim(), body, ...(provenance && provenance.trim().toLowerCase() !== shortcut.trim().toLowerCase() ? { importedFromShortcut: provenance.trim() } : {}) };
  });
  const snippets = [...existing];
  for (const value of normalized) {
    const existingShortcut = value.shortcut.toLowerCase();
    const origin = value.importedFromShortcut ?? value.shortcut;
    const originKey = origin.toLowerCase();
    if (snippets.some(item => (item.shortcut.toLowerCase() === existingShortcut ||
      (item.importedFromShortcut ?? item.shortcut).toLowerCase() === originKey)
      && item.title === value.title && item.body === value.body)) continue;
    const shortcut = uniqueSnippetShortcut(value.shortcut, snippets);
    snippets.push({ ...value, shortcut, ...(shortcut.toLowerCase() !== originKey ? { importedFromShortcut: origin } : { importedFromShortcut: undefined }), id: makeId() });
  }
  return { snippets, added: snippets.length - existing.length };
}
