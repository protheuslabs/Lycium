import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { StudioSearchOptions, StudioSearchResult } from "./codeStudioProjectSearch";

export function runStudioRegex(project: SandboxProject, options: StudioSearchOptions, signal: AbortSignal,
  replacement?: string, fileId?: string): Promise<StudioSearchResult[] | SandboxProject> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error("Search cancelled.")); return; }
    const worker = new Worker(new URL("./codeStudioSearch.worker.ts", import.meta.url));
    const finish = (error?: Error, value?: StudioSearchResult[] | SandboxProject) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
      if (error) reject(error); else resolve(value!);
    };
    const abort = () => finish(new Error("Search cancelled."));
    const timer = setTimeout(() => finish(new Error("Regular expression exceeded the time limit. Simplify the expression.")), 1500);
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = event => event.data.ok ? finish(undefined, event.data.value) : finish(new Error(event.data.error));
    worker.onerror = () => finish(new Error("Search worker failed."));
    worker.postMessage({ project, options, replacement, fileId });
  });
}
