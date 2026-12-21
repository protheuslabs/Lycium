import * as ts from "typescript";
import { createCodeStudioTypeScriptService, type TypeScriptProjectFile, type StudioLanguageQuery } from "./codeStudioTypeScriptService";

type Request = { id: number; action: "analyze" | "definition" | "intelligence"; kind?: StudioLanguageQuery; files: TypeScriptProjectFile[]; librariesUrl: string; fileName?: string; offset?: number; completionIndex?: number };
let servicePromise: Promise<ReturnType<typeof createCodeStudioTypeScriptService>> | undefined;
let initializedUrl = "";

async function getService(librariesUrl: string) {
  if (servicePromise && initializedUrl === librariesUrl) return servicePromise;
  initializedUrl = librariesUrl;
  servicePromise = (async () => {
    const response = await fetch(librariesUrl);
    if (!response.ok) throw new Error(`Could not load TypeScript standard libraries (${response.status}).`);
    const payload = await response.json() as { version?: string; libraries?: Record<string, string> };
    if (payload.version !== ts.version || !payload.libraries || !payload.libraries["lib.es2022.full.d.ts"]) throw new Error("The TypeScript standard libraries do not match the compiler version.");
    return createCodeStudioTypeScriptService(ts, payload.libraries);
  })();
  return servicePromise;
}

self.addEventListener("message", (event: MessageEvent<Request>) => {
  const request = event.data;
  void getService(request.librariesUrl).then((service) => {
    service.update(request.files);
    const result = request.action === "analyze"
      ? service.diagnostics()
      : request.action === "intelligence"
        ? service.intelligence(request.kind ?? "hover", request.fileName ?? "", request.offset ?? 0, request.completionIndex)
        : service.definition(request.fileName ?? "", request.offset ?? 0);
    self.postMessage({ id: request.id, result });
  }).catch((error: unknown) => {
    self.postMessage({ id: request.id, error: error instanceof Error ? error.message : "TypeScript language service failed." });
  });
});
