import type { StepResult } from "./codeStudioStepper";

/** Run a single inspection in a disposable worker; never execute source on the UI thread. */
export function inspectStudioBreakpoint(source: string, line: number, signal: AbortSignal): Promise<StepResult> {
  signal.throwIfAborted();
  if (source.length > 500000) return Promise.reject(new Error("Debug source exceeds the size limit."));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./codeStudioStepper.worker.ts", import.meta.url));
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
    };
    const abort = () => { finish(); reject(signal.reason ?? new DOMException("Cancelled.", "AbortError")); };
    const timer = setTimeout(() => { finish(); reject(new Error("Debug execution timed out.")); }, 5000);
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<StepResult>) => { finish(); resolve(event.data); };
    worker.onerror = () => { finish(); reject(new Error("Debug worker failed.")); };
    worker.postMessage({ command: "start", source, breakpoints: [line] });
  });
}
