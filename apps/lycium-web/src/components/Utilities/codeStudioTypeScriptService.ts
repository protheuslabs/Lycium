import type * as TypeScript from "typescript";

export type TypeScriptProjectFile = { id: string; name: string; content: string };
export type TypeScriptDiagnostic = { fileId: string; fileName: string; line: number; column: number; code: number; message: string };
export type TypeScriptDefinition = { fileId: string; fileName: string; line: number; column: number };

const normalize = (value: string) => {
  const parts: string[] = [];
  for (const part of value.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop(); else parts.push(part);
  }
  return `/${parts.join("/")}`;
};
const extensionFor = (ts: typeof TypeScript, path: string) => path.endsWith(".tsx") ? ts.Extension.Tsx : path.endsWith(".jsx") ? ts.Extension.Jsx : path.endsWith(".js") ? ts.Extension.Js : path.endsWith(".json") ? ts.Extension.Json : ts.Extension.Ts;

export function createCodeStudioTypeScriptService(ts: typeof TypeScript, standardLibraries: Record<string, string>) {
  const sourceFiles = new Map<string, TypeScriptProjectFile>();
  const scriptNames = new Map<string, string>();
  let externalDeclarations = `declare module "*";\ndeclare namespace JSX { interface IntrinsicElements { [name: string]: any } }\ndeclare module "react/jsx-runtime" { export const jsx: any; export const jsxs: any; export const Fragment: any; }\ndeclare module "react" { export type ReactNode = any; export type CSSProperties = Record<string, unknown>; export function useState<T>(initial: T | (() => T)): [T, (next: T | ((current: T) => T)) => void]; export function useEffect(effect: () => void | (() => void), deps?: unknown[]): void; export function useMemo<T>(factory: () => T, deps: unknown[]): T; export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: unknown[]): T; export function useRef<T>(initial: T): { current: T }; export function createElement(...args: any[]): any; const React: any; export default React; }\n`;
  const virtualFiles = new Map<string, string>();
  const projectPath = (fileName: string) => normalize(`/project/${fileName}`);
  const libPath = (fileName: string) => normalize(`/typescript/lib/${fileName}`);
  const toLibName = (fileName: string) => fileName.split("/").at(-1) ?? fileName;
  const languageServiceHost: TypeScript.LanguageServiceHost = {
    getCompilationSettings: () => ({
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      strict: true,
      noImplicitAny: false,
      allowJs: true,
      checkJs: true,
      allowSyntheticDefaultImports: true,
      esModuleInterop: true,
      skipLibCheck: true,
      noEmit: true,
      resolveJsonModule: true,
      types: [],
    }),
    getScriptFileNames: () => [...scriptNames.keys(), "/project/__code_studio_external_modules.d.ts"],
    getScriptVersion: (fileName) => String(sourceFiles.get(scriptNames.get(fileName) ?? "")?.content.length ?? virtualFiles.get(fileName)?.length ?? 0),
    getScriptSnapshot: (fileName) => {
      const path = normalize(fileName);
      const projectFileName = scriptNames.get(path);
      const projectFile = projectFileName ? sourceFiles.get(projectFileName) : undefined;
      const content = projectFile?.content ?? virtualFiles.get(path) ?? (path.startsWith("/typescript/lib/") ? standardLibraries[toLibName(path)] : undefined);
      return content === undefined ? undefined : ts.ScriptSnapshot.fromString(content);
    },
    getCurrentDirectory: () => "/project",
    getDefaultLibFileName: (options) => libPath(ts.getDefaultLibFileName(options)),
    useCaseSensitiveFileNames: () => true,
    readFile: (fileName) => {
      const path = normalize(fileName);
      const projectName = scriptNames.get(path);
      const file = projectName ? sourceFiles.get(projectName) : undefined;
      return file?.content ?? virtualFiles.get(path) ?? (path.startsWith("/typescript/lib/") ? standardLibraries[toLibName(path)] : undefined);
    },
    fileExists: (fileName) => {
      const path = normalize(fileName);
      return scriptNames.has(path) || virtualFiles.has(path) || (path.startsWith("/typescript/lib/") && standardLibraries[toLibName(path)] !== undefined);
    },
    resolveModuleNames: (moduleNames, containingFile) => moduleNames.map((moduleName) => {
      if (!moduleName.startsWith(".")) return undefined;
      const parent = normalize(containingFile).split("/").slice(0, -1).join("/");
      const base = normalize(`${parent}/${moduleName}`);
      const candidates = [base, ...[".tsx", ".ts", ".jsx", ".js", ".json", ".mts", ".mjs"].map((extension) => `${base}${extension}`), ...["index.tsx", "index.ts", "index.jsx", "index.js"].map((leaf) => `${base}/${leaf}`)];
      const found = candidates.find((candidate) => scriptNames.has(candidate));
      return found ? { resolvedFileName: found, extension: extensionFor(ts, found), isExternalLibraryImport: false } : undefined;
    }),
  };

  // Ambient package declarations keep npm imports visible as `any` while the sandbox
  // remains browser-only and does not claim to install or type external packages.
  virtualFiles.set("/project/__code_studio_external_modules.d.ts", externalDeclarations);
  const service = ts.createLanguageService(languageServiceHost, ts.createDocumentRegistry());

  function update(files: TypeScriptProjectFile[]) {
    sourceFiles.clear();
    scriptNames.clear();
    for (const file of files.filter((item) => /\.[cm]?[jt]sx?$/.test(item.name) && !item.content.startsWith("data:"))) {
      const path = projectPath(file.name);
      sourceFiles.set(file.name, file);
      scriptNames.set(path, file.name);
    }
    externalDeclarations = `declare module "*";\ndeclare namespace JSX { interface IntrinsicElements { [name: string]: any } }\ndeclare module "react/jsx-runtime" { export const jsx: any; export const jsxs: any; export const Fragment: any; }\ndeclare module "react" { export type ReactNode = any; export type CSSProperties = Record<string, unknown>; export function useState<T>(initial: T | (() => T)): [T, (next: T | ((current: T) => T)) => void]; export function useEffect(effect: () => void | (() => void), deps?: unknown[]): void; export function useMemo<T>(factory: () => T, deps: unknown[]): T; export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: unknown[]): T; export function useRef<T>(initial: T): { current: T }; export function createElement(...args: any[]): any; const React: any; export default React; }\n`;
    virtualFiles.set("/project/__code_studio_external_modules.d.ts", externalDeclarations);
  }

  function diagnostics(): TypeScriptDiagnostic[] {
    const result: TypeScriptDiagnostic[] = [];
    for (const file of sourceFiles.values()) {
      const path = projectPath(file.name);
      for (const diagnostic of service.getSemanticDiagnostics(path)) {
        if (!diagnostic.file || diagnostic.start === undefined) continue;
        const location = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
        result.push({ fileId: file.id, fileName: file.name, line: location.line + 1, column: location.character + 1, code: diagnostic.code, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n") });
      }
    }
    return result;
  }

  function definition(fileName: string, offset: number): TypeScriptDefinition | null {
    const path = projectPath(fileName);
    const target = service.getDefinitionAtPosition(path, offset)?.find((item) => item.fileName.startsWith("/project/"));
    if (!target) return null;
    const targetPath = normalize(target.fileName).slice("/project/".length);
    const targetFile = sourceFiles.get(targetPath);
    if (!targetFile) return null;
    const source = ts.createSourceFile(targetFile.name, targetFile.content, ts.ScriptTarget.Latest, true);
    const location = source.getLineAndCharacterOfPosition(target.textSpan.start);
    return { fileId: targetFile.id, fileName: targetFile.name, line: location.line + 1, column: location.character + 1 };
  }

  return { update, diagnostics, definition };
}
