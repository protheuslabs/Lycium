import { describe, expect, it } from "vitest";
import { makeProject, buildSandboxedSrcDoc } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, preparePlaygroundProject, resourceTags, safeResourceUrl } from "./playgroundPipeline";
import { inlinePortableAssets, portablePlaygroundHtml } from "./playgroundExport";

describe("Playground pipeline", () => {
  it("embeds responsive image candidates without changing existing data URLs", () => {
    const files = [{ id: "small", name: "img/small.png", lang: "js" as const, content: "data:image/png;base64,YWJj" },
      { id: "large", name: "public/large.png", lang: "js" as const, content: "data:image/png;base64,ZGVm" }];
    const html = inlinePortableAssets('<img srcset="../img/small.png 1x, /large.png 2x"><img srcset="data:image/png;base64,YWJj 1x">', "pages/index.html", files, "html");
    expect(html).toContain('srcset="data:image/png;base64,YWJj 1x, data:image/png;base64,ZGVm 2x"');
    expect(html).toContain('<img srcset="data:image/png;base64,YWJj 1x">');
    expect(inlinePortableAssets('<img srcset="data:image/png;base64,YWJj 1x, /large.png 2x">', "pages/index.html", files, "html"))
      .toContain('srcset="data:image/png;base64,YWJj 1x, data:image/png;base64,ZGVm 2x"');
  });
  it("relativizes root navigation only for known pages", () => {
    const project = makeProject("Test", "counter");
    project.files.push({ id: "about", name: "pages/about.html", lang: "html", content: '<a href="/?q=1#top">Home</a><a href="/pages/about.html">Self</a><a href="//example.org">External</a><a href="/unknown">Unknown</a>' });
    project.previewDocument = "pages/about.html";
    const html = portablePlaygroundHtml(project);
    expect(html).toContain('href="../index.html?q=1#top"');
    expect(html).toContain('href="about.html"');
    expect(html).toContain('href="//example.org"');
    expect(html).toContain('href="/unknown"');
  });
  it("preserves page-specific head metadata and external scripts in portable HTML", () => {
    const project = makeProject("Test", "counter");
    project.files[0]!.content = '<html><head><title>Page &amp; title</title><meta name="description" content="Details"><link rel="stylesheet" href="local.css"><script src="https://example.org/library.js"></script></head><body><h1>Page</h1></body></html>';
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("<title>Page &amp; title</title>");
    expect(html).toContain('name="description" content="Details"');
    expect(html).toContain('src="https://example.org/library.js"');
    expect(html).not.toContain('href="local.css"');
  });
  it("inlines relative and public assets without rewriting prose or external URLs", () => {
    const files = [
      { id: "image", name: "images/logo.png", lang: "js" as const, content: "data:image/png;base64,YWJj" },
      { id: "public", name: "public/icon.png", lang: "js" as const, content: "data:image/png;base64,ZGVm" },
    ];
    const html = inlinePortableAssets('<p>images/logo.png</p><img src="../images/logo.png?v=1#x"><img src="/icon.png"><a href="https://example.org/images/logo.png">link</a>', "pages/index.html", files, "html");
    expect(html).toContain('<p>images/logo.png</p>');
    expect(html).toContain('src="data:image/png;base64,YWJj#x"');
    expect(html).toContain('src="data:image/png;base64,ZGVm"');
    expect(html).toContain('href="https://example.org/images/logo.png"');
    expect(inlinePortableAssets("body{background:url('../images/logo.png')}", "styles/main.css", files, "css")).toContain("url('data:image/png;base64,YWJj')");
  });
  it("compiles SCSS and Less without modifying the source project", async () => {
    const project = makeProject("Test", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, css: "scss" };
    project.files.find(f => f.lang === "css")!.content = "$color: #123456; @mixin paint { color: $color; } .box { @include paint; }";
    const scss = await preparePlaygroundProject(project);
    expect(scss.files.find(f => f.lang === "css")?.content).toContain("color: #123456");
    expect(project.files.find(f => f.lang === "css")?.content).toContain("$color");
    project.playground.css = "less";
    project.files.find(f => f.lang === "css")!.content = "@color: #abcdef; .box { color: @color; }";
    expect((await preparePlaygroundProject(project)).files.find(f => f.lang === "css")?.content).toContain("color: #abcdef");
  });

  it("renders Markdown and transforms TypeScript only in the preview copy", async () => {
    const project = makeProject("Test", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, html: "markdown", javascript: "typescript" };
    project.files[0].content = "# A heading";
    const prepared = await preparePlaygroundProject(project);
    expect(prepared.files[0].content).toContain("<h1>A heading</h1>");
    expect(prepared.files.find(f => f.lang === "js")?.name).toBe("script.ts");
    expect(project.files[0].content).toBe("# A heading");
  });

  it("rejects unsafe resource URLs and preserves configured order", () => {
    expect(safeResourceUrl("javascript:alert(1)")).toBeNull();
    expect(safeResourceUrl("https://user:pass@example.com")).toBeNull();
    const resources = [
      { id: "1", kind: "script" as const, enabled: true, url: "https://example.com/a.js" },
      { id: "2", kind: "script" as const, enabled: false, url: "https://example.com/skip.js" },
      { id: "3", kind: "script" as const, enabled: true, url: "https://example.com/b.js" },
    ];
    const tags = resourceTags(resources);
    expect(tags).not.toContain("skip.js");
    expect(tags.indexOf("a.js")).toBeLessThan(tags.indexOf("b.js"));
    expect(() => resourceTags([{ ...resources[0], url: "http://example.com" }])).toThrow();
  });

  it("exports portable HTML without the trusted-parent bridge", () => {
    const project = makeProject("Test", "counter");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, title: 'A "title"', bodyClass: "demo" };
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("A &quot;title&quot;");
    expect(html).toContain('class="demo"');
    expect(html).not.toContain("lycium-playground");
    expect(buildSandboxedSrcDoc(project, "token").srcDoc).toContain("lycium-playground");
  });
  it("preserves locked dependency versions and peer pins in portable imports", () => {
    const project = makeProject("Pinned", "counter");
    project.packages = ["react@19.2.0", "react-dom@19.2.0"];
    project.browserPackageLock = {
      react: { requested: "19.2.0", version: "19.2.0" },
      "react-dom": { requested: "19.2.0", version: "19.2.0", peerDependencies: { react: "^19.2.0" } },
    };
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("https://esm.sh/react-dom@19.2.0?deps=react%4019.2.0");
    expect(html).toContain("https://esm.sh/react-dom@19.2.0/");
  });
});
