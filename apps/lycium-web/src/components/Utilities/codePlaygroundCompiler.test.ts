import { describe, expect, it, vi } from "vitest";
import { compileSandboxProject, mapCompiledSourceLocation } from "./codePlaygroundCompiler";
import { buildSandboxedSrcDoc, type SandboxProject } from "./codePlaygroundHelpers";
import * as esbuild from "esbuild-wasm";
import { buildStudioTestFrame } from "./codeStudioTests";
import { buildPlaygroundPages } from "./playgroundExport";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

it("rejects cancelled builds without affecting an independent build", async () => {
  const project: SandboxProject = { id: "cancel", name: "Cancel", packages: [], files: [
    { id: "entry", name: "main.js", lang: "js", content: "console.log('ready')" },
  ] };
  const cancelled = new AbortController(); cancelled.abort();
  expect(() => compileSandboxProject(project, "main.js", cancelled.signal)).toThrow();
  const active = new AbortController();
  const compiled = await compileSandboxProject(project, "main.js", active.signal);
  expect(compiled.files.find(file => file.name === "main.js")?.content).toContain("ready");
});

it("exports separate nested HTML pages with their own scripts", async () => {
  const project: SandboxProject = { id: "pages", name: "Pages", packages: [], files: [
    { id: "home", name: "index.html", lang: "html", content: '<a href="pages/about.html">About</a><script type="module" src="home.js"></script>' },
    { id: "about", name: "pages/about.html", lang: "html", content: '<h1>About page</h1><script type="module" src="./about.js"></script>' },
    { id: "h", name: "home.js", lang: "js", content: 'console.log("home-only")' },
    { id: "a", name: "pages/about.js", lang: "js", content: 'console.log("about-only")' },
  ] };
  const pages = await buildPlaygroundPages(project);
  expect(pages.map(page => page.name)).toEqual(["index.html", "pages/about.html"]);
  expect(pages[0]?.html).toContain('href="pages/about.html"');
  expect(pages[0]?.html).toContain("home-only");
  expect(pages[0]?.html).not.toContain("about-only");
  expect(pages[1]?.html).toContain("about-only");
  expect(pages[1]?.html).not.toContain("home-only");
});

const project: SandboxProject = {
  id: "multi-file",
  name: "Multi-file fixture",
  packages: ["react@19.2.0", "react-dom@19.2.0"],
  entryFile: "src/main.tsx",
  files: [
    { id: "html", name: "index.html", lang: "html", content: "<div id='root'></div>" },
    { id: "entry", name: "src/main.tsx", lang: "js", content: "import { createRoot } from 'react-dom/client'; import { App } from './components/App'; import './styles.css'; createRoot(document.getElementById('root')!).render(<App />);" },
    { id: "component", name: "src/components/App.tsx", lang: "js", content: "import message from '../message.json'; import icon from '../icon.svg'; export function App() { return <main><img src={icon}/><h1>{message.title}</h1></main>; }" },
    { id: "utility", name: "src/message.json", lang: "js", content: "{\"title\":\"Bundled\"}" },
    { id: "css", name: "src/styles.css", lang: "css", content: "main { color: rebeccapurple }" },
    { id: "svg", name: "src/icon.svg", lang: "js", content: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><circle cx=\".5\" cy=\".5\" r=\".5\"/></svg>" },
  ],
};

describe("Code Studio browser project bundler", () => {
  it("rejects a missing HTML script even when another entry exists", async () => {
    const fixture: SandboxProject = { id: "missing-page-script", name: "Missing", packages: [], previewDocument: "pages/index.html", files: [
      { id: "html", name: "pages/index.html", lang: "html", content: '<script type="module" src="./missing.ts"></script>' },
      { id: "other", name: "other.js", lang: "js", content: 'console.log("unrelated");' }
    ] };
    await expect(compileSandboxProject(fixture)).rejects.toThrow("HTML script not found or unsupported: pages/missing.ts");
    await expect(compileSandboxProject({ ...fixture, files: fixture.files.slice(0, 1) })).rejects.toThrow(/HTML script not found/);
  });
  it("bundles every local script in the selected HTML document in order", async () => {
    const fixture: SandboxProject = { id: "multi-script", name: "Scripts", packages: [], previewDocument: "pages/index.html", files: [
      { id: "html", name: "pages/index.html", lang: "html", content: '<body><script type="module" src="./first.ts"></script><script type="module" src="./second.ts"></script></body>' },
      { id: "first", name: "pages/first.ts", lang: "js", content: 'console.log("first marker");' },
      { id: "second", name: "pages/second.ts", lang: "js", content: 'console.log("second marker");' }
    ] };
    const compiled = await compileSandboxProject(fixture);
    const bundle = compiled.files.find(file => file.name === compiled.entryFile)?.content ?? "";
    expect(bundle).toContain("first marker");
    expect(bundle.indexOf("first marker")).toBeLessThan(bundle.indexOf("second marker"));
    expect(buildSandboxedSrcDoc(compiled, "multi").srcDoc).toContain("second marker");
    await expect(compileSandboxProject({ ...fixture, files: fixture.files.slice(0, 2) })).rejects.toThrow(/HTML script not found/);
  });
  it("builds tests independently of a selected static HTML preview", async () => {
    const fixture: SandboxProject = { id: "test-static-page", name: "Tests", packages: [], previewDocument: "about.html", files: [
      { id: "html", name: "about.html", lang: "html", content: "<h1>About</h1>" },
      { id: "module", name: "sum.ts", lang: "js", content: "export const sum = (a: number, b: number) => a + b;" },
      { id: "test", name: "sum.test.ts", lang: "js", content: 'import { sum } from "./sum"; test("sum", () => assert.equal(sum(1, 2), 3));' }
    ] };
    const frame = await buildStudioTestFrame(fixture, "sum.test.ts", "test-token");
    expect(frame.document).toContain("data:text/javascript;base64,");
    expect(frame.sourceMapBase64).toBeTruthy();
    expect(fixture.previewDocument).toBe("about.html");
  });
  it("reports external test dependencies rather than failing inside the isolated worker", async () => {
    const fixture: SandboxProject = { id: "external-test", name: "Tests", packages: ["example-package@1.0.0"], files: [
      { id: "test", name: "example.test.js", lang: "js", content: 'import { value } from "example-package"; test("value", () => assert.equal(value, 1));' }
    ] };
    await expect(buildStudioTestFrame(fixture, "example.test.js", "token")).rejects.toThrow(/External browser packages/);
    expect(fixture.packages).toEqual(["example-package@1.0.0"]);
  });
  it("preserves the selected document head without loading bundled scripts twice", async () => {
    const fixture: SandboxProject = { id: "page-head", name: "Pages", packages: [], previewDocument: "pages/about.html", files: [
      { id: "index", name: "index.html", lang: "html", content: "<head><title>Home</title></head><body>Home</body>" },
      { id: "about", name: "pages/about.html", lang: "html", content: '<html><head><title>About</title><meta name="description" content="About us"><style>h1{color:red}</style><link rel="stylesheet" href="./style.css"><script type="module" src="./main.js"></script></head><body>About us</body></html>' },
      { id: "main", name: "pages/main.js", lang: "js", content: 'console.log("about");' },
      { id: "style", name: "pages/style.css", lang: "css", content: "p{color:blue}" }
    ] };
    const compiled = await compileSandboxProject(fixture);
    const { srcDoc } = buildSandboxedSrcDoc(compiled, "head");
    expect(srcDoc).toContain("<title>About</title>");
    expect(srcDoc).toContain('name="description"');
    expect(srcDoc).toContain("h1{color:red}");
    expect(srcDoc).not.toContain('src="./main.js"');
    expect(srcDoc).not.toContain('href="./style.css"');
    expect(srcDoc).not.toContain("<title>Home</title>");
  });
  it("serves root URLs from the Vite public directory in module and HTML assets", async () => {
    const fixture: SandboxProject = { id: "public-assets", name: "Public assets", packages: [], entryFile: "main.ts", files: [
      { id: "html", name: "index.html", lang: "html", content: '<body><img src="/logo.png"><script src="./main.ts"></script></body>' },
      { id: "main", name: "main.ts", lang: "js", content: 'console.log(new URL("/logo.png", import.meta.url));' },
      { id: "logo", name: "public/logo.png", lang: "js", content: "data:image/png;base64,AQID" }
    ] };
    const compiled = await compileSandboxProject(fixture);
    expect(compiled.files.find(file => file.id === "main")?.content).toContain("data:image/png;base64,AQID");
    expect(buildSandboxedSrcDoc(compiled, "public").srcDoc).toContain('src="data:image/png;base64,AQID"');
  });
  it("resolves module-relative binary URLs and rebuilds when assets change", async () => {
    const fixture: SandboxProject = { id: "module-assets", name: "Assets", packages: [], entryFile: "src/main.ts", files: [
      { id: "main", name: "src/main.ts", lang: "js", content: 'console.log(new URL("../assets/icon.png", import.meta.url));' },
      { id: "icon", name: "assets/icon.png", lang: "js", content: "data:image/png;base64,AQID" }
    ] };
    const first = await compileSandboxProject(fixture);
    expect(first.files.find(file => file.id === "main")?.content).toContain("data:image/png;base64,AQID");
    const second = await compileSandboxProject({ ...fixture, files: fixture.files.map(file => file.id === "icon"
      ? { ...file, content: "data:image/png;base64,BAUG" } : file) });
    expect(second.files.find(file => file.id === "main")?.content).toContain("data:image/png;base64,BAUG");
    await expect(compileSandboxProject({ ...fixture, files: fixture.files.slice(0, 1) })).rejects.toThrow(/Missing module asset/);
  });
  it("resolves a nested HTML script entry relative to the document", async () => {
    const fixture: SandboxProject = { id: "nested-html", name: "Nested HTML", packages: [], entryFile: "wrong.js", files: [
      { id: "html", name: "pages/demo.html", lang: "html", content: '<script type="module" src="./src/main.ts"></script>' },
      { id: "wrong", name: "wrong.js", lang: "js", content: 'console.log("wrong-entry");' },
      { id: "main", name: "pages/src/main.ts", lang: "js", content: 'console.log("nested-entry");' }
    ] };
    const result = await compileSandboxProject(fixture);
    expect(result.entryFile).toBe("pages/src/main.ts");
    expect(result.files.find(file => file.id === "main")?.content).toContain("nested-entry");
  });
  it("previews only the HTML document associated with the selected entry", async () => {
    const fixture: SandboxProject = { id: "pages", name: "Pages", packages: [], files: [
      { id: "one", name: "index.html", lang: "html", content: '<body><h1>First page</h1><script src="./one.js"></script></body>' },
      { id: "two", name: "pages/two.html", lang: "html", content: '<body><h1>Second page</h1><script src="./two.js"></script></body>' },
      { id: "js1", name: "one.js", lang: "js", content: 'console.log("one");' },
      { id: "js2", name: "pages/two.js", lang: "js", content: 'console.log("two");' }
    ] };
    const compiled = await compileSandboxProject(fixture, "pages/two.js");
    const { srcDoc } = buildSandboxedSrcDoc(compiled, "pages");
    expect(srcDoc).toContain("Second page");
    expect(srcDoc).not.toContain("First page");
  });
  it("honors classic JSX factory configuration instead of injecting the automatic runtime", async () => {
    const fixture: SandboxProject = { id: "classic-jsx", name: "Classic JSX", packages: [], entryFile: "main.tsx", files: [
      { id: "main", name: "main.tsx", lang: "js", content: "const h = (tag: string) => tag; console.log(<div />);" },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"jsx":"react","jsxFactory":"h"}}' }
    ] };
    const result = await compileSandboxProject(fixture);
    const output = result.files.find(file => file.id === "main")?.content;
    expect(output).toContain('h("div"');
    expect(output).not.toContain("react/jsx-runtime");
  });
  it("reuses an unchanged module graph without losing unrelated edits", async () => {
    const build = vi.spyOn(esbuild, "build");
    const fixture: SandboxProject = { id: "graph-cache", name: "Graph", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: 'import { n } from "./value"; console.log(n);' },
      { id: "value", name: "value.ts", lang: "js", content: "export const n = 1;" },
      { id: "notes", name: "notes.md", lang: "js", content: "old" },
    ] };
    try {
      await compileSandboxProject(fixture);
      const calls = build.mock.calls.length;
      const notes = { ...fixture, files: fixture.files.map(file => file.id === "notes" ? { ...file, content: "new" } : file) };
      const reused = await compileSandboxProject(notes);
      expect(build.mock.calls.length).toBe(calls);
      expect(reused.files.find(file => file.id === "notes")?.content).toBe("new");
      const changed = { ...notes, files: notes.files.map(file => file.id === "value" ? { ...file, content: "export const n = 2;" } : file) };
      expect((await compileSandboxProject(changed)).files.find(file => file.id === "main")?.content).toContain("n = 2");
      expect(build.mock.calls.length).toBeGreaterThan(calls);
    } finally { build.mockRestore(); }
  });
  it("bundles imported binary assets without decoding their bytes as source", async () => {
    const fixture: SandboxProject = { id: "binary-import", name: "Assets", packages: [], files: [
      { id: "main", name: "src/main.ts", lang: "js", content: 'import model from "../assets/model.glb"; import data from "../assets/custom.xyz"; console.log(model, data);' },
      { id: "model", name: "assets/model.glb", lang: "js", content: "data:application/octet-stream;base64,AP+AAQ==" },
      { id: "custom", name: "assets/custom.xyz", lang: "js", content: "data:application/octet-stream;base64,AQID" },
    ] };
    const output = (await compileSandboxProject(fixture)).files.find(file => file.id === "main")?.content;
    expect(output).toContain("AP+AAQ==");
    expect(output).toContain("data:application/octet-stream,%01%02%03");
  });
  it("honors an HTML entry over a stale template entry, unless explicitly overridden", async () => {
    const fixture: SandboxProject = { id: "entry", name: "Entry", packages: [], entryFile: "old.ts", files: [
      { id: "html", name: "index.html", lang: "html", content: '<script type="module" src="./src/main.ts"></script>' },
      { id: "old", name: "old.ts", lang: "js", content: 'console.log("old");' },
      { id: "new", name: "src/main.ts", lang: "js", content: 'console.log("new");' },
    ] };
    expect((await compileSandboxProject(fixture)).entryFile).toBe("src/main.ts");
    expect((await compileSandboxProject(fixture, "old.ts")).entryFile).toBe("old.ts");
  });
  it("emits pinned CDN imports for locked package subpaths", async () => {
    const result = await compileSandboxProject({ id: "pins", name: "Pins", packages: ["react@19.2.0", "react-dom@19.2.0"],
      browserPackageLock: { react: { requested: "19.2.0", version: "19.2.0" }, "react-dom": { requested: "19.2.0", version: "19.2.0", peerDependencies: { react: "^19.2.0" } } },
      files: [{ id: "main", name: "main.js", lang: "js", content: 'import { createRoot } from "react-dom/client"; console.log(createRoot);' }] });
    expect(result.files.find(file => file.id === "main")?.content).toContain("https://esm.sh/react-dom@19.2.0/client?deps=react%4019.2.0");
  });
  it("resolves root imports only with an explicit root baseUrl", async () => {
    const fixture: SandboxProject = { id: "root-url", name: "Root", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: 'import { value } from "value"; console.log(value);' },
      { id: "value", name: "value.ts", lang: "js", content: 'export const value = "root resolved";' },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"baseUrl":"."}}' },
    ] };
    expect((await compileSandboxProject(fixture)).files.find(file => file.id === "main")?.content).toContain("root resolved");
    await expect(compileSandboxProject({ ...fixture, files: fixture.files.filter(file => file.id !== "config") })).rejects.toThrow(/Undeclared/);
  });
  it("lowers syntax to the configured target", async () => {
    const fixture: SandboxProject = { id: "target", name: "Target", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: 'const value = globalThis.example?.field; console.log(value);' },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"target":"ES2019"}}' },
    ] };
    const result = await compileSandboxProject(fixture);
    expect(result.files.find(file => file.id === "main")?.content).not.toContain("?.");
  });
  it("decodes UTF-8 source map filenames", () => {
    const json = JSON.stringify({ version: 3, sources: ["src/café.ts"], names: [], mappings: "AAAA" });
    const encoded = btoa(Array.from(new TextEncoder().encode(json), byte => String.fromCharCode(byte)).join(""));
    expect(mapCompiledSourceLocation(encoded, 1)).toEqual({ fileName: "src/café.ts", line: 1, column: 1 });
  });
  it("rejects array configuration roots", async () => {
    const fixture: SandboxProject = { id: "array-config", name: "Invalid", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: "console.log(1)" },
      { id: "config", name: "tsconfig.json", lang: "js", content: "[]" },
    ] };
    await expect(compileSandboxProject(fixture)).rejects.toThrow(/tsconfig must be an object/);
  });
  it("resolves bare imports relative to baseUrl", async () => {
    const fixture: SandboxProject = { id: "base-url", name: "Base URL", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: 'import { value } from "value"; console.log(value);' },
      { id: "value", name: "src/value.ts", lang: "js", content: 'export const value = "base URL resolved";' },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"baseUrl":"src"}}' },
    ] };
    expect((await compileSandboxProject(fixture)).files.find(file => file.id === "main")?.content).toContain("base URL resolved");
  });
  it("validates configuration even without a script entry", async () => {
    const fixture: SandboxProject = { id: "html-config", name: "HTML", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: "<h1>Hello</h1>" },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"paths":false}}' },
    ] };
    await expect(compileSandboxProject(fixture)).rejects.toThrow(/paths must be an object/);
  });
  it("rejects invalid TypeScript path mappings", async () => {
    const fixture: SandboxProject = { id: "invalid-config", name: "Invalid", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: "console.log(1)" },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"paths":{"@/*/*":["src/*"]}}}' },
    ] };
    await expect(compileSandboxProject(fixture)).rejects.toThrow(/Invalid tsconfig path mapping/);
  });
  it("resolves project tsconfig aliases", async () => {
    const fixture: SandboxProject = { id: "alias", name: "Alias", packages: [], files: [
      { id: "main", name: "main.ts", lang: "js", content: 'import { value } from "@/value"; console.log(value);' },
      { id: "value", name: "src/value.ts", lang: "js", content: 'export const value = "resolved alias";' },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{ // project aliases\n "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["src/*"], }, }, }' },
    ] };
    const result = await compileSandboxProject(fixture);
    expect(result.files.find(file => file.id === "main")?.content).toContain("resolved alias");
  });
  it("imports quoted CSV rows as objects and rejects malformed records", async () => {
    const fixture: SandboxProject = { id: "csv", name: "CSV", packages: [], files: [
      { id: "main", name: "main.js", lang: "js", content: 'import rows from "./data.csv"; console.log(rows);' },
      { id: "data", name: "data.csv", lang: "js", content: 'name,amount\n"Ada, Jr",12' },
    ] };
    const result = await compileSandboxProject(fixture);
    expect(result.files.find(file => file.id === "main")?.content).toContain("Ada, Jr");
    const invalid = { ...fixture, files: fixture.files.map(file => file.id === "data" ? { ...file, content: "a,b\n1,2,3" } : file) };
    await expect(compileSandboxProject(invalid)).rejects.toThrow(/Invalid CSV/);
  });
  it("builds explicit entries independently of the HTML entry", async () => {
    const fixture: SandboxProject = { id: "entries", name: "Entries", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: '<script type="module" src="./one.js"></script>' },
      { id: "one", name: "one.js", lang: "js", content: 'console.log("first entry")' },
      { id: "two", name: "two.js", lang: "js", content: 'console.log("second entry")' },
    ] };
    const second = await compileSandboxProject(fixture, "two.js");
    expect(second.entryFile).toBe("two.js");
    expect(second.files.find(file => file.name === "two.js")?.content).toContain("second entry");
    await expect(compileSandboxProject(fixture, "missing.js")).rejects.toThrow(/Unknown/);
  });
  it("isolates cached results and rebuilds same-length edits", async () => {
    const first = await compileSandboxProject(project);
    first.files[0]!.content = "mutated";
    const again = await compileSandboxProject(project);
    expect(again.files[0]?.content).not.toBe("mutated");
    const changed = { ...project, files: project.files.map(file => file.id === "utility" ? { ...file, content: '{"title":"Changed"}' } : file) };
    const rebuilt = await compileSandboxProject(changed);
    expect(rebuilt.files.find(file => file.id === "entry")?.content).toContain("Changed");
  });
  it("reports undeclared browser dependencies before preview execution", async () => {
    const missing = { ...project, files: [{ id: "main", name: "main.js", lang: "js" as const, content: "import value from 'missing-package'; console.log(value);" }] };
    await expect(compileSandboxProject(missing)).rejects.toThrow(/Undeclared browser dependency 'missing-package'/);
  });
  it("bundles nested TSX imports, JSON, CSS, and static assets while keeping browser packages external", async () => {
    const compiled = await compileSandboxProject(project);
    const entry = compiled.files.find((file) => file.id === "entry");
    const styles = compiled.files.find((file) => file.lang === "css");
    expect(entry?.content).toContain("Bundled");
    expect(entry?.content).toContain("data:image/svg+xml");
    expect(entry?.content).toContain('from "react-dom/client"');
    expect(styles?.content).toContain("rebeccapurple");
    const preview = buildSandboxedSrcDoc(compiled, "session");
    expect(preview.srcDoc).toContain('"react-dom"');
    expect(preview.srcDoc).toContain("rebeccapurple");
    expect(preview.srcDoc).toContain('"react-dom":"https://esm.sh/react-dom@19.2.0"');
    expect(preview.srcDoc).toContain("Bundled");
    expect(preview.blobUrls).toEqual([]);
    preview.blobUrls.forEach(URL.revokeObjectURL);
  });

  it("compiles imported Sass without changing source or accepting external imports", async () => {
    const fixture: SandboxProject = { id: "sass", name: "Sass", packages: [], files: [
      { id: "main", name: "src/main.js", lang: "js", content: 'import "./theme.scss"; console.log("ready");' },
      { id: "style", name: "src/theme.scss", lang: "css", content: "$accent: red; main { color: $accent; .title { color: blue; } }" },
    ] };
    const result = await compileSandboxProject(fixture);
    const css = result.files.find(file => file.lang === "css")?.content ?? "";
    expect(css).toContain("main .title");
    expect(css).toContain("color: red");
    expect(css).not.toContain("$accent");
    expect(fixture.files[1]?.content).toContain("$accent");
    await expect(compileSandboxProject({ ...fixture, files: fixture.files.map(file => file.id === "style" ? { ...file, content: '@use "https://example.com/private";' } : file) })).rejects.toThrow(/External Sass/);
  });
  it("resolves nested Sass partials and forwarded project modules", async () => {
    const result = await compileSandboxProject({ ...project, packages: [], entryFile: "src/main.js", files: [
      { id: "main", name: "src/main.js", lang: "js", content: 'import "./theme.scss";' },
      { id: "theme", name: "src/theme.scss", lang: "css", content: '@use "tokens"; main { color: tokens.$ink; }' },
      { id: "tokens", name: "src/_tokens.scss", lang: "css", content: '@forward "./colors/ink";' },
      { id: "ink", name: "src/colors/_ink.scss", lang: "css", content: '$ink: rebeccapurple;' },
    ] });
    expect(result.files.find(file => file.lang === "css")?.content).toContain("rebeccapurple");
  });

  it("bundles Vue CSS modules with matching scoped class exports", async () => {
    const compiled = await compileSandboxProject({ ...project, packages: ["vue@3.5.22"], entryFile: "src/main.js", files: [
      { id: "main", name: "src/main.js", lang: "js", content: 'import Card from "./Card.vue"; console.log(Card);' },
      { id: "card", name: "src/Card.vue", lang: "js", content: '<template><p :class="$style.title">Card</p></template><style module>.title { color: red }</style>' },
    ] });
    const js = compiled.files.find(file => file.id === "main")?.content ?? "";
    const css = compiled.files.find(file => file.lang === "css")?.content ?? "";
    expect(js).toContain("__cssModules");
    expect(js).toContain("title:");
    expect(css).toContain("color: red");
  });

  it("bundles Vue components with project-local template and style blocks", async () => {
    const compiled = await compileSandboxProject({ ...project, packages: ["vue@3.5.22"], entryFile: "src/main.js", files: [
      { id: "main", name: "src/main.js", lang: "js", content: 'import Card from "./Card.vue"; console.log(Card);' },
      { id: "component", name: "src/Card.vue", lang: "js", content: '<template src="./card.html"></template><style scoped src="./card.css"></style>' },
      { id: "template", name: "src/card.html", lang: "html", content: '<p>External card</p>' },
      { id: "style", name: "src/card.css", lang: "css", content: 'p { color: rebeccapurple }' },
    ] });
    expect(compiled.files.find(file => file.id === "main")?.content).toContain("External card");
    const css = compiled.files.find(file => file.lang === "css")?.content ?? "";
    expect(css).toContain("[data-v-");
    expect(css).toContain("rebeccapurple");
  });

  it("scopes nested CSS modules and emits matching class names", async () => {
    const compiled = await compileSandboxProject({ ...project, packages: [], entryFile: "src/main.ts", files: [
      { id: "main", name: "src/main.ts", lang: "js", content: 'import styles from "./components/Card.module.css"; console.log(styles.title);' },
      { id: "css", name: "src/components/Card.module.css", lang: "css", content: ".title { color: rebeccapurple }" },
    ] });
    const js = compiled.files.find(file => file.id === "main")?.content ?? "";
    const css = compiled.files.find(file => file.lang === "css")?.content ?? "";
    expect(js).toContain("title:");
    expect(js).toContain("Card_title");
    expect(css).toContain("Card_title");
    expect(css).toContain("rebeccapurple");
  });

  it("reports a missing nested import with the original importing file", async () => {
    const broken = { ...project, files: project.files.map((file) => file.id === "entry" ? { ...file, content: "import './components/Missing';" } : file) };
    await expect(compileSandboxProject(broken)).rejects.toThrow(/Cannot resolve '\.\/components\/Missing' imported by 'src\/main\.tsx'/);
  });

  it("uses the declared entry and package version ranges from package.json", async () => {
    const withManifest = { ...project, packages: ["react", "react-dom"], files: [...project.files, { id: "manifest", name: "package.json", lang: "js" as const, content: '{"dependencies":{"react":"^18.3.1","react-dom":"18.3.1"}}' }] };
    const compiled = await compileSandboxProject(withManifest);
    expect(compiled.packages).toEqual(expect.arrayContaining(["react@^18.3.1", "react-dom@18.3.1"]));
  });

  it("uses package.json as the authoritative manifest when declarations disagree", async () => {
    const withManifest = { ...project, files: [...project.files, { id: "manifest", name: "package.json", lang: "js" as const, content: '{"dependencies":{"react":"18.3.1","react-dom":"18.3.1"}}' }] };
    const compiled = await compileSandboxProject(withManifest);
    expect(compiled.packages).toContain("react@18.3.1");
    expect(compiled.packages).not.toContain("react@19.2.0");
  });

  it("bundles inline document modules with relative imports", async () => {
    const compiled = await compileSandboxProject({ ...project, packages: [], previewDocument: "pages/index.html", files: [
      { id: "page", name: "pages/index.html", lang: "html", content: '<html><body><script type="module">import { value } from "./value.js"; console.log(value);</script></body></html>' },
      { id: "value", name: "pages/value.js", lang: "js", content: 'export const value = "inline-module-result";' },
    ] });
    expect(compiled.compiledDocumentModules).toBe(true);
    expect(compiled.files.find(file => file.name === compiled.entryFile)?.content).toContain("inline-module-result");
  });

  it("maps bundled runtime coordinates to their original TSX file and line", async () => {
    const entry = { ...project.files[1], content: 'import { App } from "./components/App"; console.log(App);' };
    const component = { ...project.files[2], content: 'export function App() {\n  throw new Error("source-map-target");\n}' };
    const compiled = await compileSandboxProject({ ...project, files: [project.files[0], entry, component] });
    const bundle = compiled.files.find((file) => file.id === "entry")?.content ?? "";
    const generatedOffset = bundle.indexOf('new Error("source-map-target")');
    const generatedPosition = bundle.slice(0, generatedOffset);
    const line = generatedPosition.split("\n").length;
    const column = generatedPosition.length - generatedPosition.lastIndexOf("\n");

    expect(compiled.sourceMapBase64).toBeTruthy();
    expect(mapCompiledSourceLocation(compiled.sourceMapBase64, line, column)).toMatchObject({
      fileName: expect.stringContaining("src/components/App.tsx"),
      line: 2,
    });
  });
});
