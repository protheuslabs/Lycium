import { describe, expect, it } from "vitest";
import {
  buildNotebookSandboxSrcDoc,
  buildNotebookKernelWorkerSource,
  isNotebookKernelMessage,
  NOTEBOOK_EXECUTION_TIMEOUT_MS,
  NOTEBOOK_MAX_RESULT_BYTES,
  NOTEBOOK_MAX_STREAM_CHARS,
  PYODIDE_BASE_URL,
} from "./notebookKernelSandbox";

const sessionId = "12345678-1234-4234-8234-123456789abc";

describe("Notebook Studio browser kernel boundary", () => {
  it("loads a pinned Pyodide runtime in a restrictive opaque-origin frame", () => {
    const document = buildNotebookSandboxSrcDoc(sessionId);
    expect(document).toContain(`const sessionId = "${sessionId}"`);
    expect(document).toContain(PYODIDE_BASE_URL);
    expect(document).toContain("default-src 'none'");
    expect(document).toContain("connect-src https://cdn.jsdelivr.net");
    expect(document).toContain("worker-src blob:");
    expect(document).toContain("new Worker(workerUrl)");
    expect(document).toContain("form-action 'none'");
    expect(document).toContain("object-src 'none'");
    expect(document).not.toContain("allow-same-origin");
    expect(NOTEBOOK_EXECUTION_TIMEOUT_MS).toBe(30_000);
  });

  it("generates syntactically valid iframe JavaScript", () => {
    const document = buildNotebookSandboxSrcDoc(sessionId);
    const script = document.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeDefined();
    expect(() => new Function(script!)).not.toThrow();
  });

  it("generates a syntactically valid dedicated worker with the pinned Python runtime", () => {
    const worker = buildNotebookKernelWorkerSource();
    expect(worker).toContain("importScripts(baseUrl + \"pyodide.js\")");
    expect(worker).toContain(PYODIDE_BASE_URL);
    expect(() => new Function(worker)).not.toThrow();
  });

  it("accepts only bounded messages from the current kernel session", () => {
    expect(isNotebookKernelMessage({ sessionId, type: "status", status: "ready" }, sessionId)).toBe(true);
    expect(isNotebookKernelMessage({ sessionId: "another-session", type: "status", status: "ready" }, sessionId)).toBe(false);
    expect(isNotebookKernelMessage({ sessionId, type: "status", status: "connected-to-network" }, sessionId)).toBe(false);
    expect(isNotebookKernelMessage({ sessionId, type: "stream", requestId: "run-1", name: "stdout", text: "ok" }, sessionId)).toBe(true);
    expect(isNotebookKernelMessage({ sessionId, type: "stream", requestId: "run-1", name: "debug", text: "ok" }, sessionId)).toBe(false);
    expect(isNotebookKernelMessage({ sessionId, type: "stream", requestId: "run-1", name: "stdout", text: "x".repeat(NOTEBOOK_MAX_STREAM_CHARS + 1) }, sessionId)).toBe(false);
    expect(isNotebookKernelMessage({ sessionId, type: "file-result", fileName: "data.csv", requestId: "sync-1" }, sessionId)).toBe(true);
    expect(isNotebookKernelMessage({ sessionId, type: "run", requestId: "run-1", code: "alert(1)" }, sessionId)).toBe(false);
  });

  it("rejects result payloads that exceed the transfer limit", () => {
    expect(isNotebookKernelMessage({ sessionId, type: "result", requestId: "run-1", output: [{ output_type: "stream", name: "stdout", text: "ok" }] }, sessionId)).toBe(true);
    const tooLarge = { sessionId, type: "result", requestId: "run-1", output: [{ output_type: "stream", name: "stdout", text: "x".repeat(NOTEBOOK_MAX_RESULT_BYTES + 1) }] };
    expect(isNotebookKernelMessage(tooLarge, sessionId)).toBe(false);
  });
});
