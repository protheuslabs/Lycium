import type * as TypeScript from "typescript";
import { studioBuildConfig, studioAliasPaths } from "./codeStudioBuildConfig";

export type TypeScriptProjectFile = { id: string; name: string; content: string };
export type TypeScriptDiagnostic = { fileId: string; fileName: string; line: number; column: number; code: number; message: string };
export type StudioLanguageQuery = "completion" | "completionDetails" | "hover" | "references" | "rename" | "symbols" | "signature" | "fixes" | "organizeImports";
export type StudioCodeFix = { description: string; changes: { fileName: string; start: number; length: number; text: string }[] };
export type StudioLanguageResult = {
  completions?: string[];
  completionItems?: { name: string; kind: string; source?: string; insertText?: string }[];
  completionDetails?: { detail: string; documentation: string; changes: { fileName: string; start: number; length: number; text: string }[] };
  hover?: string;
  signature?: string;
  signatureParts?: { label: string; active: boolean }[];
  fixes?: StudioCodeFix[];
  locations?: (TypeScriptDefinition & { start: number; length: number; prefix?: string; suffix?: string; name?: string })[];
};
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
  const versions = new Map<string, number>();
  let buildConfig = studioBuildConfig({ files: [] });
  let configError: string | undefined;
  let configFile: TypeScriptProjectFile | undefined;
  const projectPath = (fileName: string) => normalize(`/project/${fileName}`);
  const libPath = (fileName: string) => normalize(`/typescript/lib/${fileName}`);
  const toLibName = (fileName: string) => fileName.split("/").at(-1) ?? fileName;
  const languageServiceHost: TypeScript.LanguageServiceHost = {
    getCompilationSettings: () => ({
      ...ts.convertCompilerOptionsFromJson(buildConfig.compilerOptions, "/project").options,
      target: typeof buildConfig.compilerOptions.target === "string"
        ? (ts.convertCompilerOptionsFromJson({ target: buildConfig.compilerOptions.target }, "/project").options.target ?? ts.ScriptTarget.ES2022)
        : ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.convertCompilerOptionsFromJson(buildConfig.compilerOptions, "/project").options.jsx ?? ts.JsxEmit.ReactJSX,
      strict: typeof buildConfig.compilerOptions.strict === "boolean" ? buildConfig.compilerOptions.strict : true,
      noImplicitAny: typeof buildConfig.compilerOptions.noImplicitAny === "boolean" ? buildConfig.compilerOptions.noImplicitAny : false,
      ...(typeof buildConfig.compilerOptions.noUncheckedIndexedAccess === "boolean" ? { noUncheckedIndexedAccess: buildConfig.compilerOptions.noUncheckedIndexedAccess } : {}),
      allowJs: true,
      checkJs: true,
      allowSyntheticDefaultImports: true,
      esModuleInterop: true,
      ...(typeof buildConfig.compilerOptions.useDefineForClassFields === "boolean" ? { useDefineForClassFields: buildConfig.compilerOptions.useDefineForClassFields } : {}),
      ...(typeof buildConfig.compilerOptions.experimentalDecorators === "boolean" ? { experimentalDecorators: buildConfig.compilerOptions.experimentalDecorators } : {}),
      ...(typeof buildConfig.compilerOptions.verbatimModuleSyntax === "boolean" ? { verbatimModuleSyntax: buildConfig.compilerOptions.verbatimModuleSyntax } : {}),
      skipLibCheck: true,
      noEmit: true,
      resolveJsonModule: true,
      types: [],
    }),
    getScriptFileNames: () => [...scriptNames.keys(), ...[...virtualFiles.keys()].filter(path => path.endsWith(".d.ts"))],
    getScriptVersion: (fileName) => String(versions.get(normalize(fileName)) ?? 0),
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
      // Let TypeScript interpret package exports, conditional types and subpaths.
      // The host is virtual and cannot access the filesystem or network.
      const resolved = ts.resolveModuleName(moduleName, containingFile, languageServiceHost.getCompilationSettings(), languageServiceHost).resolvedModule;
      if (resolved) return resolved;
      if (!moduleName.startsWith(".")) {
        for (const alias of studioAliasPaths(moduleName, buildConfig)) {
          const base = projectPath(alias);
          const found = [base, ...[".ts", ".tsx", ".js", ".jsx", ".d.ts", ".json"].map(ext => base + ext), base + "/index.ts", base + "/index.tsx", base + "/index.js"].find(path => scriptNames.has(path));
          if (found) return { resolvedFileName: found, extension: extensionFor(ts, found), isExternalLibraryImport: false };
        }
        const root = normalize("/project/node_modules/" + moduleName);
        const manifest = virtualFiles.get(root + "/package.json");
        let declaration: string | undefined;
        try {
          const parsed = manifest && JSON.parse(manifest) as { types?: string; typings?: string };
          declaration = parsed ? parsed.types ?? parsed.typings : undefined;
        } catch { /* Try index declarations. */ }
        const candidates = [declaration && normalize(root + "/" + declaration), root + ".d.ts", root + "/index.d.ts"].filter((path): path is string => Boolean(path));
        const found = candidates.find(path => virtualFiles.has(path));
        return found ? { resolvedFileName: found, extension: ts.Extension.Dts, isExternalLibraryImport: true } : undefined;
      }
      const parent = normalize(containingFile).split("/").slice(0, -1).join("/");
      const base = normalize(`${parent}/${moduleName}`);
      const candidates = [base, ...[".d.ts", ".d.mts", ".d.cts", ".tsx", ".ts", ".jsx", ".js", ".json", ".mts", ".mjs"].map((extension) => `${base}${extension}`), ...["index.d.ts", "index.tsx", "index.ts", "index.jsx", "index.js"].map((leaf) => `${base}/${leaf}`)];
      const found = candidates.find((candidate) => scriptNames.has(candidate) || virtualFiles.has(candidate));
      return found ? { resolvedFileName: found, extension: extensionFor(ts, found), isExternalLibraryImport: false } : undefined;
    }),
  };

  // Ambient package declarations keep npm imports visible as `any` while the sandbox
  // remains browser-only and does not claim to install or type external packages.
  virtualFiles.set("/project/__code_studio_external_modules.d.ts", externalDeclarations);
  const service = ts.createLanguageService(languageServiceHost, ts.createDocumentRegistry());

  function update(files: TypeScriptProjectFile[]) {
    configFile = files.find(file => file.name === "tsconfig.json");
    const previousConfig = JSON.stringify(buildConfig);
    try { buildConfig = studioBuildConfig({ files }); configError = undefined; }
    catch (error) {
      buildConfig = studioBuildConfig({ files: [] });
      configError = error instanceof Error ? error.message : "Invalid tsconfig.json.";
    }
    const previous = new Map([...sourceFiles.values()].map(file => [projectPath(file.name), file.content]));
    const previousVirtual = new Map(virtualFiles);
    sourceFiles.clear();
    scriptNames.clear();
    virtualFiles.clear();
    for (const file of files.filter((item) => /\.[cm]?[jt]sx?$/.test(item.name) && !item.content.startsWith("data:"))) {
      const path = projectPath(file.name);
      sourceFiles.set(file.name, file);
      scriptNames.set(path, file.name);
    }
    for (const file of files.filter(item => item.name.startsWith("node_modules/") && /(?:\.d\.[cm]?ts|\/package\.json)$/.test(item.name))) {
      const path = projectPath(file.name);
      scriptNames.delete(path); sourceFiles.delete(file.name);
      virtualFiles.set(path, file.content);
    }
    externalDeclarations = `declare module "*";\ndeclare namespace JSX { interface IntrinsicElements { [name: string]: any } }\ndeclare module "react/jsx-runtime" { export const jsx: any; export const jsxs: any; export const Fragment: any; }\ndeclare module "react" { export type ReactNode = any; export type CSSProperties = Record<string, unknown>; export function useState<T>(initial: T | (() => T)): [T, (next: T | ((current: T) => T)) => void]; export function useEffect(effect: () => void | (() => void), deps?: unknown[]): void; export function useMemo<T>(factory: () => T, deps: unknown[]): T; export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: unknown[]): T; export function useRef<T>(initial: T): { current: T }; export function createElement(...args: any[]): any; const React: any; export default React; }\n`;
    virtualFiles.set("/project/__code_studio_external_modules.d.ts", externalDeclarations);
    const current = new Map([...virtualFiles, ...[...sourceFiles.values()].map(file => [projectPath(file.name), file.content] as const)]);
    const configChanged = previousConfig !== JSON.stringify(buildConfig);
    for (const [path, content] of current) {
      if (configChanged || (previous.get(path) ?? previousVirtual.get(path)) !== content) versions.set(path, (versions.get(path) ?? 0) + 1);
    }
    for (const path of [...previous.keys(), ...previousVirtual.keys()]) {
      if (!current.has(path)) versions.set(path, (versions.get(path) ?? 0) + 1);
    }
  }

  function diagnostics(): TypeScriptDiagnostic[] {
    const result: TypeScriptDiagnostic[] = [];
    const config = configFile;
    if (configError && config) result.push({ fileId: config.id, fileName: config.name, line: 1, column: 1, code: 90001, message: configError });
    for (const file of sourceFiles.values()) {
      const path = projectPath(file.name);
      for (const diagnostic of [...service.getSyntacticDiagnostics(path), ...service.getSemanticDiagnostics(path)]) {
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

  function intelligence(kind: StudioLanguageQuery, fileName: string, offset: number, completionIndex = 0): StudioLanguageResult {
    const path = projectPath(fileName);
    const completionEntries = () => {
      const entries = (service.getCompletionsAtPosition(path, offset, { includeCompletionsForModuleExports: true, includeCompletionsWithInsertText: true })?.entries ?? [])
        .map(item => ({ name: item.name, kind: item.kind, source: item.source, insertText: item.insertText, data: item.data, importPath: undefined as string | undefined }));
      const prefix = sourceFiles.get(fileName)?.content.slice(0, offset).match(/[\w$]+$/)?.[0] ?? "";
      if (prefix.length < 2) return entries.slice(0, 200);
      const matching = entries.filter(entry => entry.name.toLowerCase().startsWith(prefix.toLowerCase()));
      entries.splice(0, entries.length, ...matching);
      for (const [name, file] of sourceFiles) {
        if (name === fileName || !/\.[cm]?[jt]sx?$/.test(name)) continue;
        const tree = ts.createSourceFile(name, file.content, ts.ScriptTarget.Latest, true);
        for (const statement of tree.statements) {
          if (!ts.canHaveModifiers(statement) || !ts.getModifiers(statement)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
            || ts.getModifiers(statement)?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) continue;
          const names = ts.isVariableStatement(statement) ? statement.declarationList.declarations.map(d => d.name)
            : "name" in statement ? [(statement as TypeScript.NamedDeclaration).name] : [];
          for (const node of names) {
            if (!node || !ts.isIdentifier(node) || !node.text.toLowerCase().startsWith(prefix.toLowerCase()) || entries.some(e => e.name === node.text && e.source)) continue;
            const from = fileName.split("/").slice(0, -1), to = name.replace(/\.[cm]?[jt]sx?$/, "").split("/");
            while (from.length && from[0] === to[0]) { from.shift(); to.shift(); }
            const relative = [...from.map(() => ".."), ...to].join("/");
            const importPath = relative.startsWith(".") ? relative : "./" + relative;
            entries.unshift({ name: node.text, kind: ts.ScriptElementKind.functionElement, source: importPath, insertText: undefined, data: undefined, importPath });
          }
        }
      }
      return entries.slice(0, 200);
    };
    const location = (filePath: string, start: number, length: number, extra: { prefix?: string; suffix?: string; name?: string } = {}) => {
      const name = scriptNames.get(filePath);
      const file = name && sourceFiles.get(name);
      const source = service.getProgram()?.getSourceFile(filePath);
      if (!file || !source) return null;
      const point = source.getLineAndCharacterOfPosition(start);
      return { fileId: file.id, fileName: file.name, line: point.line + 1, column: point.character + 1, start, length, ...extra };
    };
    if (kind === "organizeImports") {
      const changes = service.organizeImports({ type: "file", fileName: path }, {}, {});
      return { fixes: [{ description: "Organize imports", changes: changes.flatMap(change => {
        const name = scriptNames.get(normalize(change.fileName));
        return name ? change.textChanges.map(edit => ({ fileName: name, start: edit.span.start, length: edit.span.length, text: edit.newText })) : [];
      }) }] };
    }
    if (kind === "fixes") {
      const diagnostics = [...service.getSyntacticDiagnostics(path), ...service.getSemanticDiagnostics(path)]
        .filter(item => item.start !== undefined && item.length !== undefined && item.start <= offset && offset <= item.start + item.length);
      return { fixes: diagnostics.flatMap(item => service.getCodeFixesAtPosition(path, item.start!, item.start! + item.length!, [item.code], {}, {}))
        .filter(fix => fix.changes.every(change => scriptNames.has(normalize(change.fileName))))
        .slice(0, 12).map(fix => ({ description: fix.description, changes: fix.changes.flatMap(change => change.textChanges.map(edit => ({
          fileName: scriptNames.get(normalize(change.fileName))!, start: edit.span.start, length: edit.span.length, text: edit.newText,
        }))) })) };
    }
    if (kind === "completionDetails") {
      const entry = completionEntries()[completionIndex];
      if (!entry) return {};
      if (entry.importPath) return { completionDetails: { detail: entry.name, documentation: "Import from " + entry.importPath,
        changes: [{ fileName, start: 0, length: 0, text: `import { ${entry.name} } from "${entry.importPath}";\n` }] } };
      const details = service.getCompletionEntryDetails(path, offset, entry.name, {}, entry.source, {}, entry.data);
      if (!details) return {};
      return { completionDetails: { detail: ts.displayPartsToString(details.displayParts), documentation: ts.displayPartsToString(details.documentation),
        changes: (details.codeActions ?? []).flatMap(action => action.changes.flatMap(change => {
          const name = scriptNames.get(normalize(change.fileName));
          return name === fileName ? change.textChanges.map(edit => ({ fileName: name, start: edit.span.start, length: edit.span.length, text: edit.newText })) : [];
        })) } };
    }
    if (kind === "completion") {
      const entries = completionEntries();
      return { completions: entries.map(item => item.name), completionItems: entries.map(item => ({ name: item.name, kind: item.kind, source: item.source, insertText: item.insertText })) };
    }
    if (kind === "signature") {
      const help = service.getSignatureHelpItems(path, offset, {});
      const item = help?.items[help.selectedItemIndex];
      if (!item) return {};
      const display = ts.displayPartsToString;
      const parameters = item.parameters.map(parameter => display(parameter.displayParts));
      const parts = [{ label: display(item.prefixDisplayParts), active: false }];
      parameters.forEach((label, index) => {
        if (index) parts.push({ label: display(item.separatorDisplayParts), active: false });
        parts.push({ label, active: index === (help?.argumentIndex ?? 0) });
      });
      parts.push({ label: display(item.suffixDisplayParts), active: false });
      return { signature: parts.map(part => part.label).join(""), signatureParts: parts };
    }
    if (kind === "hover") {
      const info = service.getQuickInfoAtPosition(path, offset);
      return { hover: info ? ts.displayPartsToString(info.displayParts) : undefined };
    }
    if (kind === "references") return { locations: (service.getReferencesAtPosition(path, offset) ?? []).flatMap(item => {
      const result = location(item.fileName, item.textSpan.start, item.textSpan.length);
      return result ? [result] : [];
    }) };
    if (kind === "rename") {
      const info = service.getRenameInfo(path, offset, { allowRenameOfImportPath: false });
      if (!info.canRename) throw new Error(info.localizedErrorMessage);
      return { locations: (service.findRenameLocations(path, offset, false, false, true) ?? []).flatMap(item => {
        const result = location(item.fileName, item.textSpan.start, item.textSpan.length, { prefix: item.prefixText, suffix: item.suffixText });
        return result ? [result] : [];
      }) };
    }
    const locations: NonNullable<StudioLanguageResult["locations"]> = [];
    for (const filePath of scriptNames.keys()) {
      const tree = service.getNavigationTree(filePath);
      const visit = (node: TypeScript.NavigationTree) => {
        const span = node.nameSpan ?? node.spans[0];
        const result = span && location(filePath, span.start, span.length, { name: node.text });
        if (result) locations.push(result);
        for (const child of node.childItems ?? []) visit(child);
      };
      for (const child of tree.childItems ?? []) visit(child);
      if (locations.length >= 200) break;
    }
    return { locations: locations.slice(0, 200) };
  }

  return { update, diagnostics, definition, intelligence };
}
