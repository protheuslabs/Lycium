import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type StudioSearchOptions = { query: string; caseSensitive: boolean; regex: boolean };
export type StudioSearchResult = { file: SandboxProject["files"][number]; line: number; snippet: string; from: number; to: number };

function matcher(options: StudioSearchOptions) {
  const query = options.query.trim();
  if (!query || query.length > 256) return null;
  const pattern = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try { return new RegExp(pattern, options.caseSensitive ? "g" : "gi"); } catch { return null; }
}

/** Search and replacement share line boundaries and exclude binary assets. */
export function searchStudioProject(project: SandboxProject, options: StudioSearchOptions, limit = 2000): StudioSearchResult[] {
  const pattern = matcher(options);
  if (!pattern) return [];
  const results: StudioSearchResult[] = [];
  for (const file of project.files) {
    if (file.content.startsWith("data:")) continue;
    let offset = 0, line = 0;
    for (const text of file.content.split("\n")) {
      line++;
      pattern.lastIndex = 0;
      for (const match of text.matchAll(pattern)) {
        if (results.length >= limit) return results;
        const from = offset + (match.index ?? 0);
        results.push({ file, line, snippet: text.trim().slice(0, 300) || "(blank line)", from, to: from + match[0].length });
      }
      offset += text.length + 1;
    }
  }
  return results;
}

export function replaceStudioMatches(project: SandboxProject, options: StudioSearchOptions, replacement: string, fileIds?: ReadonlySet<string>): SandboxProject {
  const pattern = matcher(options);
  if (!pattern) throw new Error("Invalid search expression.");
  return { ...project, files: project.files.map(file => file.content.startsWith("data:") || (fileIds && !fileIds.has(file.id)) ? file : {
    ...file, content: file.content.split("\n").map(line => {
      pattern.lastIndex = 0;
      // Literal search also treats dollar signs in the replacement literally.
      return options.regex ? line.replace(pattern, replacement) : line.replace(pattern, () => replacement);
    }).join("\n"),
  }) };
}
