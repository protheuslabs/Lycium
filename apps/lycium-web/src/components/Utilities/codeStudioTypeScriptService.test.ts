import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";
import { createCodeStudioTypeScriptService } from "./codeStudioTypeScriptService";

const libraryDirectory = join(process.cwd(), "node_modules/typescript/lib");
const libraries = Object.fromEntries(readdirSync(libraryDirectory)
  .filter((name) => /^lib\..+\.d\.ts$/.test(name))
  .map((name) => [name, readFileSync(join(libraryDirectory, name), "utf8")]));

describe("Code Studio TypeScript language service", () => {
  it("surfaces invalid project configuration and clears the error after repair", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const config = { id: "config", name: "tsconfig.json", content: '{"extends":"external"}' };
    service.update([config]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "config", code: 90001, message: expect.stringContaining("extends") })]));
    service.update([{ ...config, content: '{}' }]);
    expect(service.diagnostics()).toEqual([]);
  });
  it("provides import edits for exported-symbol completions", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: "const result = scal" };
    service.update([app, { id: "lib", name: "math.ts", content: "export function scale(n: number) { return n * 2; }" }]);
    const items = service.intelligence("completion", app.name, app.content.length).completionItems ?? [];
    const index = items.findIndex(item => item.name === "scale" && item.source);
    expect(index, JSON.stringify(items.filter(item => item.name.includes("scal")))).toBeGreaterThanOrEqual(0);
    const details = service.intelligence("completionDetails", app.name, app.content.length, index).completionDetails;
    expect(details?.changes.some(change => change.text.includes("./math"))).toBe(true);
  });
  it("resolves package export subpaths from declaration snapshots", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: 'import { scale } from "math-kit/vector"; scale("bad");' };
    service.update([app,
      { id: "manifest", name: "node_modules/math-kit/package.json", content: '{"exports":{"./vector":{"types":"./types/vector.d.ts"}}}' },
      { id: "types", name: "node_modules/math-kit/types/vector.d.ts", content: "export declare function scale(value: number): number;" }]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "app", code: 2345 })]));
  });
  it("organizes imports without changing unrelated files", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: "import { unused, used } from './lib';\nused();" };
    service.update([app, { id: "lib", name: "lib.ts", content: "export const unused = 1; export function used() {}" }]);
    const changes = service.intelligence("organizeImports", app.name, 0).fixes?.[0].changes ?? [];
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every(change => change.fileName === app.name)).toBe(true);
    let content = app.content;
    for (const change of changes.sort((a, b) => b.start - a.start)) content = content.slice(0, change.start) + change.text + content.slice(change.start + change.length);
    expect(content).not.toContain("unused");
    expect(content).toContain("used");
  });
  it("reports syntax errors in project problems", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    service.update([{ id: "broken", name: "broken.ts", content: "const value = ;" }]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "broken", code: 1109 })]));
  });
  it("navigates bare imports using baseUrl", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: 'import { value } from "value"; value.toFixed();' };
    service.update([app, { id: "value", name: "src/value.ts", content: "export const value = 42;" },
      { id: "config", name: "tsconfig.json", content: '{"compilerOptions":{"baseUrl":"src"}}' }]);
    expect(service.definition(app.name, app.content.lastIndexOf("value"))).toMatchObject({ fileId: "value" });
    expect(service.diagnostics().filter(item => item.fileId === "app")).toEqual([]);
  });
  it("applies project null checking settings", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const source = { id: "app", name: "app.ts", content: "const value: string = null;" };
    service.update([source, { id: "config", name: "tsconfig.json", content: '{"compilerOptions":{"strict":false}}' }]);
    expect(service.diagnostics().filter(item => item.fileId === "app")).toEqual([]);
    service.update([source, { id: "config", name: "tsconfig.json", content: '{"compilerOptions":{"strict":true}}' }]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "app", code: 2322 })]));
  });
  it("applies inherited checking options and refreshes diagnostics after edits", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const source = { id: "app", name: "app.ts", content: "export function example() { const unused = 1; return 2; }" };
    const config = { id: "config", name: "tsconfig.json", content: '{"extends":"./base"}' };
    const base = { id: "base", name: "base.json", content: '{"compilerOptions":{"noUnusedLocals":true}}' };
    service.update([source, config, base]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "app", code: 6133 })]));
    service.update([source, config, { ...base, content: '{"compilerOptions":{"noUnusedLocals":false}}' }]);
    expect(service.diagnostics().filter(item => item.fileId === "app")).toEqual([]);
  });
  it("navigates tsconfig path aliases", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: 'import { value } from "@/value"; value.toFixed();' };
    service.update([app, { id: "value", name: "src/value.ts", content: "export const value = 42;" },
      { id: "config", name: "tsconfig.json", content: '{"compilerOptions":{"paths":{"@/*":["src/*"]}}}' }]);
    expect(service.definition(app.name, app.content.lastIndexOf("value"))).toMatchObject({ fileId: "value" });
  });
  it("offers a project import fix for an unresolved exported symbol", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: "const result = scale(2);" };
    service.update([app, { id: "lib", name: "math.ts", content: "export function scale(n: number) { return n * 2; }" }]);
    const fixes = service.intelligence("fixes", app.name, app.content.indexOf("scale")).fixes ?? [];
    expect(fixes).toEqual(expect.arrayContaining([expect.objectContaining({
      changes: expect.arrayContaining([expect.objectContaining({ fileName: "app.ts", text: expect.stringContaining("./math") })]),
    })]));
  });
  it("updates same-length edits and resolves package declarations and signatures", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: "import { scale } from 'math-kit';\nscale('bad');" };
    const manifest = { id: "manifest", name: "node_modules/math-kit/package.json", content: '{"types":"index.d.ts"}' };
    const declaration = { id: "types", name: "node_modules/math-kit/index.d.ts", content: "export declare function scale(value: number): number;" };
    service.update([app, manifest, declaration]);
    expect(service.diagnostics()).toEqual(expect.arrayContaining([expect.objectContaining({ fileId: "app", code: 2345 })]));
    expect(service.intelligence("signature", app.name, app.content.indexOf("'bad'") + 1).signature).toContain("value: number");
    service.update([app, manifest, { ...declaration, content: declaration.content.replace("number", "string") }]);
    expect(service.diagnostics().filter(item => item.fileId === "app")).toEqual([]);
  });
  it("identifies the active signature argument", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const app = { id: "app", name: "app.ts", content: "declare function mix(first: number, second: string): void;\nmix(1, 'x');" };
    service.update([app]);
    const help = service.intelligence("signature", app.name, app.content.indexOf("'x'") + 1);
    expect(help.signatureParts?.filter(part => part.active)).toEqual([{ label: "second: string", active: true }]);
  });
  it("checks types across project files and resolves imported symbol definitions", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const user = { id: "user", name: "src/user.ts", content: "export type User = { name: string };\nexport const getUser = (): User => ({ name: 'Ada' });" };
    const appContent = "import { getUser } from './user';\nconst user = getUser();\nuser.age;";
    const app = { id: "app", name: "src/app.ts", content: appContent };
    service.update([user, app]);

    expect(service.diagnostics()).toEqual(expect.arrayContaining([
      expect.objectContaining({ fileId: "app", code: 2339, message: expect.stringContaining("age") }),
    ]));
    expect(service.definition(app.name, appContent.indexOf("getUser();"))).toMatchObject({ fileId: "user", fileName: "src/user.ts", line: 2 });
  });

  it("returns project-wide references, rename spans, hover and completions", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const source = { id: "a", name: "a.ts", content: "export const count = 1;" };
    const consumer = { id: "b", name: "b.ts", content: "import { count } from './a';\nconst doubled = count * 2;" };
    service.update([source, consumer]);
    const offset = consumer.content.lastIndexOf("count");
    expect(service.intelligence("hover", consumer.name, offset).hover).toContain("count");
    expect(service.intelligence("references", consumer.name, offset).locations?.map(item => item.fileId)).toContain("a");
    expect(service.intelligence("rename", consumer.name, offset).locations?.length).toBeGreaterThan(1);
    expect(service.intelligence("symbols", consumer.name, offset).locations?.some(item => item.name === "doubled")).toBe(true);
    expect(service.intelligence("completion", consumer.name, offset + 2).completions).toContain("count");
  });
});
