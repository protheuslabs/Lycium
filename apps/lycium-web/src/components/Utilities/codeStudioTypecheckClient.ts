import type { TypeScriptDefinition, TypeScriptDiagnostic, TypeScriptProjectFile, StudioLanguageQuery, StudioLanguageResult } from "./codeStudioTypeScriptService";

type Response = { id: number; result?: unknown; error?: string };
type Pending = { resolve: (value: Response) => void; reject: (error: Error) => void };
let worker: Worker | null = null;
let nextRequestId = 0;
const pending = new Map<number, Pending>();

function getWorker() {
  if (worker) return worker;
  const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
  const workerUrl = `${basePath}/code-studio/typecheck-worker.js`;
  worker = new Worker(new URL(workerUrl, window.location.origin), { name: "lycium-code-studio-typescript" });
  worker.addEventListener("message", (event: MessageEvent<Response>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    if (event.data.error) request.reject(new Error(event.data.error));
    else request.resolve(event.data);
  });
  worker.addEventListener("error", () => {
    for (const request of pending.values()) request.reject(new Error("The TypeScript worker stopped unexpectedly."));
    pending.clear();
    worker?.terminate();
    worker = null;
  });
  return worker;
}

function request<T>(payload: Omit<{ id: number; action: "analyze" | "definition" | "intelligence"; kind?: StudioLanguageQuery; files: TypeScriptProjectFile[]; librariesUrl: string; fileName?: string; offset?: number; completionIndex?: number }, "id">) {
  const id = ++nextRequestId;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: (response) => resolve(response.result as T), reject });
    try { getWorker().postMessage({ id, ...payload }); }
    catch (error) { pending.delete(id); reject(error instanceof Error ? error : new Error("Could not start the TypeScript worker.")); }
  });
}

export function analyzeCodeStudioProject(files: TypeScriptProjectFile[], librariesUrl: string) {
  return request<TypeScriptDiagnostic[]>({ action: "analyze", files, librariesUrl });
}

export function findCodeStudioDefinition(files: TypeScriptProjectFile[], fileName: string, offset: number, librariesUrl: string) {
  return request<TypeScriptDefinition | null>({ action: "definition", files, fileName, offset, librariesUrl });
}

export function queryCodeStudioLanguage(files: TypeScriptProjectFile[], fileName: string, offset: number, kind: StudioLanguageQuery, librariesUrl: string, completionIndex?: number) {
  return request<StudioLanguageResult>({ action: "intelligence", files, fileName, offset, kind, librariesUrl, completionIndex });
}
