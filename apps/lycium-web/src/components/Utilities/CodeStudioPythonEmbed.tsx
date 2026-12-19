"use client";

import { useEffect, useRef, useState } from "react";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import type { NotebookDataFile } from "./notebookModel";

const NO_FILES: NotebookDataFile[] = [];

/** Mount only after an explicit run; Pyodide is downloaded by the notebook kernel on demand. */
export function CodeStudioPythonEmbed({ source, runId, onOutput }: {
  source: string; runId: number; onOutput: (text: string, error?: boolean) => void;
}) {
  const kernel = useRef<NotebookKernelHandle>(null);
  const completed = useRef(0);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Starting Python kernel");
  const outputRef = useRef(onOutput);
  outputRef.current = onOutput;
  useEffect(() => {
    if (!ready || !runId || completed.current === runId || !kernel.current) return;
    completed.current = runId;
    void kernel.current.run(crypto.randomUUID(), source, "python").then(output => {
      for (const item of output) {
        if (item.output_type === "error") outputRef.current(`${item.ename}: ${item.evalue}`, true);
        else if ("data" in item && typeof item.data?.["text/plain"] === "string") outputRef.current(item.data["text/plain"]);
      }
    }).catch(error => outputRef.current(error instanceof Error ? error.message : "Python execution failed.", true));
  }, [ready, runId, source]);
  return <section aria-label="Python runtime"><p role="status">{status}</p>
    <NotebookKernelFrame ref={kernel} notebookId="code-studio-python-embed" files={NO_FILES} timeoutMs={120_000}
      onStatus={(state, detail) => { setStatus(detail ?? state); if (state === "idle" || state === "ready") setReady(true); }}
      onStream={(_id, name, text) => outputRef.current(text, name === "stderr")}
      onRestart={reason => setStatus(reason)} />
  </section>;
}
