"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { NOTEBOOK_MAX_PROJECT_FILES, NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT, type NotebookDataFile, type NotebookLanguage, type NotebookOutput } from "./notebookModel";
import { buildNotebookSandboxSrcDoc, isNotebookKernelMessage, NOTEBOOK_EXECUTION_TIMEOUT_MS, type NotebookKernelStatus } from "./notebookKernelSandbox";

export type NotebookKernelHandle = {
  run: (requestId: string, code: string, language: NotebookLanguage) => Promise<NotebookOutput[]>;
  installPackage: (packageName: string) => void;
  restart: (reason?: string) => void;
};

type Props = {
  notebookId: string;
  files: NotebookDataFile[];
  onStatus: (status: NotebookKernelStatus, detail?: string) => void;
  onStream: (requestId: string, name: "stdout" | "stderr", text: string) => void;
  onRestart: (reason: string) => void;
};

type PendingRun = { resolve: (output: NotebookOutput[]) => void; reject: (error: Error) => void; timeout: number };

function createSessionId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-notebook-kernel-session`;
}

export const NotebookKernelFrame = forwardRef<NotebookKernelHandle, Props>(function NotebookKernelFrame({ notebookId, files, onStatus, onStream, onRestart }, ref) {
  const [sessionId, setSessionId] = useState(createSessionId);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const frameReadyRef = useRef(false);
  const filesReadyRef = useRef(false);
  const filesRef = useRef(files);
  const pendingRef = useRef(new Map<string, PendingRun>());
  const fileSyncRequestRef = useRef("");
  const postFileStatusRef = useRef<"idle" | "ready">("idle");
  const callbacksRef = useRef({ onStatus, onStream, onRestart });
  filesRef.current = files;
  callbacksRef.current = { onStatus, onStream, onRestart };

  const sendFiles = useCallback(async () => {
    const frame = iframeRef.current?.contentWindow;
    if (!frame || !frameReadyRef.current) return;
    try {
      const projectFiles = filesRef.current;
      const totalBytes = projectFiles.reduce((sum, file) => sum + file.size, 0);
      if (projectFiles.length > NOTEBOOK_MAX_PROJECT_FILES || totalBytes > NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT) {
        throw new Error("Notebook runtime files exceed the 100-file or 100 MB project limit.");
      }
      const encoded = await Promise.all(projectFiles.map(async file => ({ name: file.name, bytes: await file.blob.arrayBuffer() })));
      const transfer = encoded.map(file => file.bytes);
      const requestId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-project-files`;
      filesReadyRef.current = false;
      fileSyncRequestRef.current = requestId;
      frame.postMessage({ type: "files", sessionId, requestId, files: encoded }, "*", transfer);
    } catch (error) {
      callbacksRef.current.onStatus("error", `Could not make project files available to Python: ${String(error)}`);
    }
  }, [sessionId]);

  useLayoutEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const frame = iframeRef.current?.contentWindow;
      if (!frame || event.source !== frame || event.origin !== "null" || !isNotebookKernelMessage(event.data, sessionId)) return;
      const message = event.data;
      if (message.type === "status") {
        if (message.status === "idle") {
          frameReadyRef.current = true;
          filesReadyRef.current = false;
          postFileStatusRef.current = "idle";
          callbacksRef.current.onStatus("starting", "Preparing this notebook's project files");
          void sendFiles();
        } else if (message.status === "ready" && !filesReadyRef.current) {
          // The runtime can finish starting while an initial file sync is pending.
          // Keep the UI unavailable until the matching file acknowledgement arrives.
        } else {
          callbacksRef.current.onStatus(message.status, message.detail);
        }
      } else if (message.type === "stream") {
        callbacksRef.current.onStream(message.requestId, message.name, message.text);
      } else if (message.type === "result") {
        const pending = pendingRef.current.get(message.requestId);
        if (!pending) return;
        window.clearTimeout(pending.timeout);
        pendingRef.current.delete(message.requestId);
        pending.resolve(message.output);
      } else if (message.type === "file-result") {
        if (message.fileName === "__project_files_ready__" && message.requestId === fileSyncRequestRef.current) {
          filesReadyRef.current = true;
          fileSyncRequestRef.current = "";
          callbacksRef.current.onStatus(postFileStatusRef.current, "Project files are ready in this notebook's isolated kernel");
        } else if (message.error) {
          callbacksRef.current.onStatus("error", `Project file ${message.fileName}: ${message.error}`);
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sendFiles, sessionId]);

  useEffect(() => {
    if (!frameReadyRef.current) return;
    filesReadyRef.current = false;
    postFileStatusRef.current = "ready";
    callbacksRef.current.onStatus("starting", "Updating notebook project files");
    void sendFiles();
    // File updates are deliberately sent only to this notebook's isolated frame.
  }, [files, notebookId, sendFiles]);

  useEffect(() => () => {
    for (const pending of pendingRef.current.values()) {
      window.clearTimeout(pending.timeout);
      pending.reject(new Error("The notebook kernel was closed."));
    }
    pendingRef.current.clear();
    frameReadyRef.current = false;
    filesReadyRef.current = false;
  }, [notebookId]);

  const reset = (reason: string) => {
    frameReadyRef.current = false;
    filesReadyRef.current = false;
    fileSyncRequestRef.current = "";
    for (const pending of pendingRef.current.values()) {
      window.clearTimeout(pending.timeout);
      pending.reject(new Error(reason));
    }
    pendingRef.current.clear();
    callbacksRef.current.onStatus("restarting", reason);
    callbacksRef.current.onRestart(reason);
    setSessionId(createSessionId());
  };

  useImperativeHandle(ref, () => ({
    run: (requestId, code, language) => new Promise((resolve, reject) => {
      const frame = iframeRef.current?.contentWindow;
      if (!frame || !frameReadyRef.current || !filesReadyRef.current) {
        reject(new Error("The browser kernel is not ready yet."));
        return;
      }
      const timeout = window.setTimeout(() => {
        pendingRef.current.delete(requestId);
        reset("Execution exceeded 30 seconds. The isolated kernel was restarted and its variables were cleared.");
        reject(new Error("Execution timed out after 30 seconds. The kernel restarted, so its variables were cleared."));
      }, NOTEBOOK_EXECUTION_TIMEOUT_MS);
      pendingRef.current.set(requestId, { resolve, reject, timeout });
      frame.postMessage({ type: "run", sessionId, requestId, language, code }, "*");
    }),
    installPackage: packageName => {
      if (!frameReadyRef.current || !filesReadyRef.current) {
        callbacksRef.current.onStatus("error", "Run a Python cell first to start the kernel, then load a package.");
        return;
      }
      iframeRef.current?.contentWindow?.postMessage({ type: "package", sessionId, packageName }, "*");
    },
    restart: reason => reset(reason ?? "Kernel restarted; variables in memory were cleared."),
  }), [sessionId]);

  const onLoad = () => {
    frameReadyRef.current = false;
    filesReadyRef.current = false;
    const frame = iframeRef.current?.contentWindow;
    if (!frame) return;
    frame.postMessage({ type: "initialize", sessionId, files: [] }, "*");
    callbacksRef.current.onStatus("starting", "Isolated kernel frame is ready");
    // The initial file transfer is repeated when the frame reports ready.
  };

  return <iframe
    key={`${notebookId}:${sessionId}`}
    ref={iframeRef}
    className="notebook-kernel-frame"
    title="Isolated notebook code execution"
    sandbox="allow-scripts"
    referrerPolicy="no-referrer"
    srcDoc={buildNotebookSandboxSrcDoc(sessionId)}
    onLoad={onLoad}
    aria-hidden="true"
    tabIndex={-1}
  />;
});
