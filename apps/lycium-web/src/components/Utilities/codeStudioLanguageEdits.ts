import type { SandboxProject } from "./codePlaygroundHelpers";
import type { StudioCodeFix } from "./codeStudioTypeScriptService";

/** Prepare an atomic review against the exact source revision queried by TypeScript. */
export function prepareStudioLanguageReview(project: SandboxProject, fix: StudioCodeFix) {
  const paths = [...new Set(fix.changes.map(change => change.fileName))];
  return paths.map(path => {
    const file = project.files.find(item => item.name === path);
    if (!file || file.content.startsWith("data:")) throw new Error("Fix references an unavailable source file.");
    const edits = fix.changes.filter(change => change.fileName === path).sort((a, b) => b.start - a.start);
    let after = file.content;
    let boundary = after.length;
    for (const edit of edits) {
      if (!Number.isInteger(edit.start) || !Number.isInteger(edit.length) || edit.start < 0 || edit.length < 0 || edit.start + edit.length > boundary) throw new Error("Fix contains invalid or overlapping edits.");
      after = after.slice(0, edit.start) + edit.text + after.slice(edit.start + edit.length);
      boundary = edit.start;
    }
    return { path, before: file.content, after };
  }).filter(change => change.before !== change.after);
}
