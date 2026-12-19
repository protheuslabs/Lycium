"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import type { NotebookDataFile } from "./notebookModel";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { buildPythonProjectCode, PythonResultCollector } from "../../runtime/codeStudioPython";

const NO_FILES: NotebookDataFile[] = [];
export type PythonAgentHandle = {
  run: (project: SandboxProject, path: string, test: boolean, signal: AbortSignal) => Promise<ReturnType<PythonResultCollector["result"]>>;
};

/** Mounted only on an explicitly authorized Python request. */
export const CodeStudioPythonAgent = forwardRef<PythonAgentHandle>(function CodeStudioPythonAgent(_, ref) {
  const kernel = useRef<NotebookKernelHandle>(null);
  const collector = useRef(new PythonResultCollector());
  const ready = useRef(false);
  const waiter = useRef<{ resolve: () => void; reject: (error: Error) => void } | null>(null);
  const busy = useRef(false);
  useImperativeHandle(ref, () => ({
    run: async (project, path, test, signal) => {
      if (busy.current) throw new Error("Python execution is already active.");
      signal.throwIfAborted();
      const code = buildPythonProjectCode(project, path, [], test);
      busy.current = true;
      const abort = () => { waiter.current?.reject(new Error("Python execution cancelled.")); kernel.current?.restart("Python execution cancelled."); };
      signal.addEventListener("abort", abort, { once: true });
      try {
        if (!ready.current) await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error("Python kernel startup timed out.")), 120_000);
          waiter.current = {
            resolve: () => { window.clearTimeout(timer); resolve(); },
            reject: error => { window.clearTimeout(timer); reject(error); },
          };
        });
        signal.throwIfAborted();
        collector.current = new PythonResultCollector();
        const output = await kernel.current!.run(crypto.randomUUID(), code, "python");
        signal.throwIfAborted();
        const failure = output.find(item => item.output_type === "error");
        if (failure?.output_type === "error") throw new Error(failure.evalue);
        return collector.current.result();
      } finally {
        signal.removeEventListener("abort", abort); waiter.current = null; busy.current = false;
      }
    },
  }), []);
  return <div hidden><NotebookKernelFrame ref={kernel} notebookId="code-studio-agent-python" files={NO_FILES} timeoutMs={120_000}
    onStatus={(state, detail) => {
      ready.current = state === "ready" || state === "idle";
      if (ready.current) waiter.current?.resolve();
      if (state === "error") waiter.current?.reject(new Error(detail ?? "Python kernel failed."));
    }}
    onStream={(_id, name, text) => { if (name === "stdout") collector.current.add(text); }}
    onRestart={reason => { ready.current = false; waiter.current?.reject(new Error(reason)); }} /></div>;
});
