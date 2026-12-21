import { replaceStudioMatches, searchStudioProject, type StudioSearchOptions } from "./codeStudioProjectSearch";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

self.onmessage = (event: MessageEvent<{ project: SandboxProject; options: StudioSearchOptions; replacement?: string; fileId?: string }>) => {
  const { project, options, replacement, fileId } = event.data;
  try {
    if (options.query.length > 256) throw new Error("Search expressions are limited to 256 characters.");
    if (options.regex) new RegExp(options.query, options.caseSensitive ? "g" : "gi");
    const value = replacement === undefined ? searchStudioProject(project, options) :
      replaceStudioMatches(project, options, replacement, fileId ? new Set([fileId]) : undefined);
    self.postMessage({ ok: true, value });
  } catch (error) {
    self.postMessage({ ok: false, error: error instanceof Error ? error.message : "Search failed." });
  }
};
