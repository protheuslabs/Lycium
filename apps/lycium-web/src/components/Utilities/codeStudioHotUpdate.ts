import type { SandboxProject } from "./codePlaygroundHelpers";

/** Opt-in only: arbitrary module replacement cannot preserve application state safely. */
export function supportsStudioHotUpdate(project: SandboxProject) {
  const entry = project.files.find(file => file.name === project.entryFile)
    ?? project.files.find(file => /^(?:index)\.[cm]?[jt]sx?$/i.test(file.name))
    ?? project.files.find(file => /\.[cm]?[jt]sx?$/i.test(file.name));
  return Boolean(entry && /\bexport\s+(?:async\s+)?function\s+onStudioUpdate\s*\(/.test(entry.content));
}

export function isStudioHotUpdate(previous: SandboxProject | null, next: SandboxProject) {
  if (!previous || previous.id !== next.id || previous.files.length !== next.files.length || !supportsStudioHotUpdate(previous) || !supportsStudioHotUpdate(next)) return false;
  let changed = false;
  const files = next.files.map((file, index) => {
    const old = previous.files[index];
    if (!old || old.id !== file.id || old.name !== file.name || old.lang !== file.lang) return file;
    if (/\.[cm]?[jt]sx?$/i.test(file.name)) {
      if (old.content !== file.content) changed = true;
      return { ...file, content: "" };
    }
    return file;
  });
  const oldFiles = previous.files.map(file => /\.[cm]?[jt]sx?$/i.test(file.name) ? { ...file, content: "" } : file);
  return changed && JSON.stringify({ ...previous, files: oldFiles }) === JSON.stringify({ ...next, files });
}
