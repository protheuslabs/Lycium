import type { SandboxProject } from "./codePlaygroundHelpers";
import { playgroundConfig } from "./playgroundPipeline";

/** Only plain CSS changes can be applied without re-executing JavaScript. */
export function isStudioStyleOnlyUpdate(previous: SandboxProject | null, next: SandboxProject): boolean {
  if (!previous || previous.id !== next.id || previous.files.length !== next.files.length) return false;
  const config = playgroundConfig(next);
  if (config.css !== "css" || config.cssProcessing?.prefixes || config.cssProcessing?.nesting || (config.cssProcessing?.reset && config.cssProcessing.reset !== "none") || next.files.some(file => file.content.startsWith("data:") || /\.module\.css$/i.test(file.name))) return false;
  let changed = false;
  const files = next.files.map((file, index) => {
    const old = previous.files[index];
    if (!old || old.id !== file.id || old.name !== file.name || old.lang !== file.lang) return file;
    if (file.lang === "css" && /\.css$/i.test(file.name)) {
      if (old.content !== file.content) changed = true;
      return { ...file, content: "" };
    }
    return file;
  });
  if (!changed) return false;
  const oldFiles = previous.files.map(file => file.lang === "css" && /\.css$/i.test(file.name) ? { ...file, content: "" } : file);
  return JSON.stringify({ ...previous, files: oldFiles }) === JSON.stringify({ ...next, files });
}
