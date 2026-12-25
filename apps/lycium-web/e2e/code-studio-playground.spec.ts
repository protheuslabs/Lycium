import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile, mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("portable build exports navigable pages with individual titles", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.proposeChanges([
    { path: "index.html", content: '<html><head><title>Home</title></head><body><a href="pages/about.html">About</a></body></html>' },
    { path: "pages/about.html", content: '<html><head><title>About us</title><meta name="description" content="About page"></head><body><h1>About content</h1><a href="../index.html">Home</a></body></html>' },
  ]));
  const review = page.locator(".cp-change-review-panel");
  for (let i = 0; i < 2; i++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Project Options" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export build" }).click();
  const archive = unzipSync(new Uint8Array(await readFile((await (await pending).path())!)));
  const dir = await mkdtemp(join(tmpdir(), "lycium-pages-"));
  const standalone = await context.newPage();
  try {
    for (const name of ["dist/index.html", "dist/pages/about.html"]) {
      const path = join(dir, name); await mkdir(dirname(path), { recursive: true });
      await writeFile(path, archive[name]!);
    }
    await standalone.goto(pathToFileURL(join(dir, "dist/index.html")).href);
    await expect(standalone).toHaveTitle("Home");
    await standalone.getByRole("link", { name: "About" }).click();
    await expect(standalone).toHaveTitle("About us");
    await expect(standalone.getByRole("heading", { name: "About content" })).toBeVisible();
    await standalone.getByRole("link", { name: "Home" }).click();
    await expect(standalone).toHaveTitle("Home");
  } finally { await standalone.close(); await rm(dir, { recursive: true, force: true }); }
});

for (const framework of ["Vue", "Svelte", "Preact"]) {
  test(framework + " component template renders and responds to input", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/Lycium/utilities/code-playground");
    await page.getByRole("button", { name: "Templates", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(framework + " component counter") }).click();
    const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
    await preview.getByRole("button", { name: "Count: 0" }).click({ timeout: 90_000 });
    await expect(preview.getByRole("button", { name: "Count: 1" })).toBeVisible();
  });
}

async function cssEditor(page: import("@playwright/test").Page, mobile = false) {
  const tabs = page.getByRole("group", { name: "Editor tabs" });
  if (mobile || await tabs.isVisible()) {
    await expect(tabs).toBeVisible();
    await tabs.getByRole("button", { name: "CSS" }).click();
    return page.locator(".cs-playground-editor[data-mobile-active=true] .cm-content");
  }
  return page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "CSS", exact: true }) }).locator(".cm-content");
}

test("PostCSS nesting transforms preview without changing authored CSS", async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  const editor = await cssEditor(page, isMobile);
  await editor.fill("body { & #count { color: rgb(12, 34, 56); } }");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("PostCSS nesting").check();
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator("#count")).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
  await expect(editor).toContainText("& #count");
  await editor.fill("body { & #count { color: rgb(65, 43, 21); } }");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator("#count")).toHaveCSS("color", "rgb(65, 43, 21)", { timeout: 60_000 });
});

test("Individual editor dividers resize and persist on desktop", async ({ page, isMobile }) => {
  test.skip(isMobile, "Mobile uses editor tabs instead of dividers.");
  await page.goto("/Lycium/utilities/code-playground");
  const divider = page.getByRole("separator", { name: "Resize html editor" });
  await expect(divider).toBeVisible();
  const panel = page.locator(".cs-playground-editor").first();
  const before = (await panel.boundingBox())!.width;
  await divider.focus();
  await divider.press("ArrowRight");
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeGreaterThan(before);
  await page.reload();
  await expect(divider).toBeVisible();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeGreaterThan(before);
  await page.getByRole("button", { name: "Reset layout" }).click();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeCloseTo(before, 0);
});

test("Playground edits, preserves CSS-only runtime state, switches modes and exports", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  await preview.getByRole("button", { name: "+", exact: true }).click();
  const css = await cssEditor(page);
  await css.click();
  await css.press("ControlOrMeta+a");
  await page.keyboard.insertText("body { color: rgb(12, 34, 56); }");
  await expect(css).toContainText("rgb(12, 34, 56)");
  await expect(preview.locator("body")).toHaveCSS("color", "rgb(12, 34, 56)");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await expect(page.getByLabel("Workspace layout")).toBeVisible();
  await page.getByRole("button", { name: "Simple", exact: true }).click();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export build" }).click();
  const download = await downloadPromise;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(archive["src/index.html"]).toBeTruthy();
  const html = strFromU8(archive["dist/index.html"]);
  expect(html).not.toContain("lycium-playground");
  const dir = await mkdtemp(join(tmpdir(), "lycium-playground-"));
  const path = join(dir, "index.html");
  await writeFile(path, html);
  const standalone = await context.newPage();
  await standalone.goto(pathToFileURL(path).href);
  await expect(standalone.getByRole("heading", { name: "Counter" })).toBeVisible();
  await standalone.getByRole("button", { name: "+", exact: true }).click();
  await expect(standalone.getByText("1", { exact: true })).toBeVisible();
});

test("Project duplication is independent and deleted copies can be restored after reload", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  const projectPicker = page.getByLabel("Select project");
  const originalId = await projectPicker.inputValue();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  const copyId = await projectPicker.inputValue();
  expect(copyId).not.toBe(originalId);
  const css = await cssEditor(page);
  await css.click();
  await css.press("ControlOrMeta+a");
  await page.keyboard.insertText("body { color: rgb(12, 34, 56); }");
  await expect(css).toContainText("rgb(12, 34, 56)");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Local project · Saved/)).toBeVisible();
  await projectPicker.selectOption(originalId);
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(await cssEditor(page)).not.toContainText("rgb(12, 34, 56)");
  await projectPicker.selectOption(copyId);
  await page.getByRole("button", { name: "Project Options" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Restore project" }).click();
  await expect(projectPicker).toHaveValue(copyId);
  await expect(await cssEditor(page)).toContainText("rgb(12, 34, 56)");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator("body")).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
});

test("Stylus compiles variables and nesting, rejects file imports and recovers", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("CSS preprocessor").selectOption("stylus");
  const source = await cssEditor(page);
  await source.fill("accent = #123456\nbody\n  color accent\n  h1\n    color accent");
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.locator("body")).toHaveCSS("color", "rgb(18, 52, 86)", { timeout: 60_000 });
  await expect(preview.getByRole("heading", { name: "Counter" })).toHaveCSS("color", "rgb(18, 52, 86)");
  await source.fill('@import "private"');
  await expect(page.getByText(/Filesystem imports and file functions are unavailable/).first()).toBeVisible({ timeout: 60_000 });
  await source.fill("body\n  color red");
  await expect(preview.locator("body")).toHaveCSS("color", "rgb(255, 0, 0)", { timeout: 60_000 });
});

test("Pug renders expressions and reports unsupported includes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("HTML preprocessor").selectOption("pug");
  const tabs = page.getByRole("group", { name: "Editor tabs" });
  if (await tabs.isVisible()) await tabs.getByRole("button", { name: "HTML" }).click();
  const editor = page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "HTML", exact: true }) }).locator(".cm-content");
  const source = await tabs.isVisible() ? page.locator('.cs-playground-editor[data-mobile-active="true"] .cm-content') : editor;
  const replaceSource = async (value: string) => {
    await source.click();
    await source.press("ControlOrMeta+a");
    await page.keyboard.insertText(value);
    await expect(source).toContainText(value.split("\n").at(-1)!);
  };
  await replaceSource("- const total = 6 * 7\nh1.answer= total");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "42" })).toBeVisible({ timeout: 60_000 });
  await replaceSource("include missing.pug");
  await expect(page.getByText(/Pug includes and inheritance require a filesystem/).first()).toBeVisible({ timeout: 60_000 });
  await replaceSource("h1 Recovered");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Recovered" })).toBeVisible({ timeout: 60_000 });
});

test("Playground compiles SCSS and reports invalid resources", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("CSS preprocessor").selectOption("scss");
  const css = await cssEditor(page);
  await css.fill("$accent: #123456; .card { color: $accent; }");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator(".card")).toHaveCSS("color", "rgb(18, 52, 86)", { timeout: 60_000 });
  await page.getByLabel("New resource URL").fill("http://example.com/test.js");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".cs-playground-settings [role=alert]")).toContainText("HTTPS");
});

test("Playground renders preprocessor templates and restores saved work", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  const frame = page.frameLocator('iframe[title="Code Studio Preview"]');
  for (const [template, text, color] of [
    ["SCSS mixins", "SCSS is working", "rgb(56, 92, 170)"],
    ["Less variables", "Less is working", "rgb(40, 108, 102)"],
  ]) {
    await page.getByRole("button", { name: "Templates", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(template) }).click();
    await expect(frame.getByText(text)).toHaveCSS("background-color", color, { timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Markdown document/ }).click();
  await expect(frame.getByRole("heading", { name: "Markdown preview" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Local project · Saved/)).toBeVisible({ timeout: 60_000 });
  await page.reload();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  await expect(frame.getByRole("heading", { name: "Markdown preview" })).toBeVisible({ timeout: 60_000 });
});

test("Playground mobile tabs and results remain accessible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.getByRole("group", { name: "Editor tabs" })).toBeVisible();
  await page.getByRole("group", { name: "Editor tabs" }).getByRole("button", { name: "CSS" }).click();
  await expect(page.locator(".cs-playground-editor[data-mobile-active=true] .cm-content")).toBeVisible();
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  expect(await page.locator("body").evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(390);
});

test("Shared examples render in a read-only or results-only embed without local projects", async ({ page }) => {
  test.setTimeout(90_000);
  const project = { id: "shared", name: "Example", packages: [], files: [
    { id: "html", name: "index.html", lang: "html", content: "<h1>Embedded example</h1>" },
    { id: "css", name: "styles.css", lang: "css", content: "h1 { color: rgb(12, 34, 56) }" },
    { id: "js", name: "script.js", lang: "js", content: "" },
  ] };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify({ version: 1, project }))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio?view=split&readonly=1#code=${encoded}`);
  await expect(page.getByRole("main", { name: "Code Studio example" })).toBeVisible();
  await expect(page.locator(".cm-content")).toHaveAttribute("contenteditable", "false");
  await expect(page.locator('iframe[title="Example result"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "Embedded example" })).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
  await page.goto(`/Lycium/embed/code-studio?view=results#code=${encoded}`);
  await expect(page.locator(".cm-content")).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "Embedded example" })).toBeVisible({ timeout: 60_000 });
});

test("Editable instructional artifacts run isolated edits and reset", async ({ page }) => {
  test.setTimeout(90_000);
  const artifact = {
    version: 2, artifactId: "lesson", language: "html", runtime: "browser", mode: "editable",
    execution: { autoRun: false }, permissions: { edit: true, run: true, handoff: false },
    project: { id: "lesson", name: "Lesson", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: "<h1>Original</h1>" },
    ] },
  };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  const editor = page.locator(".cm-content");
  await expect(editor).toBeEditable();
  await expect(page.getByRole("button", { name: "Open in Code Studio" })).toHaveCount(0);
  await editor.fill("<h1>Edited</h1>");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Example result"]');
  await expect(preview.getByRole("heading", { name: "Edited" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(editor).toContainText("Original");
  await expect(page.locator('iframe[title="Example result"]')).toHaveCount(0);
});

test("Static code blocks highlight source without mounting an editor or runtime", async ({ page }) => {
  test.setTimeout(120_000);
  const artifact = { version: 2, artifactId: "static", language: "javascript", runtime: "browser", mode: "static",
    execution: { autoRun: false }, permissions: { edit: false, run: false, handoff: false },
    project: { id: "static", name: "Static", packages: [], files: [{ id: "js", name: "script.js", lang: "js", content: "const answer = 42;" }] } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  await expect(page.locator(".cs-static-source .tok-keyword")).toHaveText("const");
  await expect(page.locator(".cs-static-source")).toContainText("const answer = 42;");
  await expect(page.locator(".cm-editor, iframe")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Run", exact: true })).toHaveCount(0);
});

test("Instructional authors can hide optional block actions", async ({ page }) => {
  const artifact = { version: 2, artifactId: "controls", language: "javascript", runtime: "browser", mode: "console",
    execution: { autoRun: false }, permissions: { edit: true, run: true, handoff: true },
    controls: { copySource: false, downloadSource: false, handoff: false },
    project: { id: "controls", name: "Controls", packages: [], files: [{ id: "js", name: "script.js", lang: "js", content: "console.log(42)" }] } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Copy source|Download source|Open in Code Studio/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByLabel("Console output")).toContainText("42", { timeout: 60_000 });
});

test("Playground artifacts reuse the workspace and execute isolated edits", async ({ page }) => {
  const artifact = { version: 2, artifactId: "playground", language: "multifile", runtime: "browser", mode: "playground",
    execution: { autoRun: false }, permissions: { edit: true, run: true, handoff: false },
    project: { id: "pg", name: "Playground", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: "<h1>Original</h1>" },
      { id: "css", name: "styles.css", lang: "css", content: "h1 { color: red }" },
      { id: "js", name: "script.js", lang: "js", content: "console.log('ready')" },
    ] } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  const html = page.locator('.cs-playground-editor').first().locator('.cm-content');
  await html.fill("<h1>Edited</h1>");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "Edited" })).toBeVisible({ timeout: 60_000 });
});

test("Embedded Playground reports external resource failure", async ({ page, context }) => {
  await context.route("https://example.com/missing.js", route => route.fulfill({ status: 404, body: "Not found" }));
  const artifact = { version: 2, artifactId: "resources", language: "multifile", runtime: "browser", mode: "playground",
    execution: { autoRun: false }, permissions: { edit: true, run: true, handoff: false },
    project: { id: "resources", name: "Resources", packages: [], files: [{ id: "html", name: "index.html", lang: "html", content: "<h1>Resource test</h1>" }],
      playground: { resources: [{ id: "missing", kind: "script", enabled: true, url: "https://example.com/missing.js" }] } } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByText("failed", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.frameLocator('iframe[title="Example result"]').getByRole("heading", { name: "Resource test" })).toBeVisible();
});

test("Code block handoff opens the full IDE for a reviewed copy", async ({ page, context }) => {
  const artifact = { version: 2, artifactId: "handoff", language: "javascript", runtime: "browser", mode: "split",
    execution: { autoRun: false }, permissions: { edit: false, run: true, handoff: true },
    project: { id: "handoff", name: "Handoff", packages: [], files: [{ id: "js", name: "script.js", lang: "js", content: "console.log(42)" }] } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  const opened = context.waitForEvent("page");
  await page.getByRole("button", { name: "Open in Code Studio" }).click();
  const ide = await opened;
  await expect(ide.getByRole("button", { name: "Advanced", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(ide.getByRole("button", { name: "Save Copy & Run" })).toBeVisible();
  await ide.close();
});

test("Repeated embedded runs release their iframe and reset execution state", async ({ page }) => {
  test.setTimeout(120_000);
  const artifact = { version: 2, artifactId: "lifecycle", language: "javascript", runtime: "browser", mode: "split",
    execution: { autoRun: false }, permissions: { edit: true, run: true, handoff: false },
    project: { id: "lifecycle", name: "Lifecycle", packages: [], files: [
      { id: "html", name: "index.html", lang: "html", content: "<button>Ready</button>" },
      { id: "js", name: "script.js", lang: "js", content: "let n = 0; document.querySelector('button').onclick = () => { document.querySelector('button').textContent = String(++n); }; setInterval(() => console.log('tick'), 1000);" },
    ] } };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  const result = page.frameLocator('iframe[title="Example result"]');
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await result.getByRole("button", { name: "Ready" }).click({ timeout: 60_000 });
    await expect(result.getByRole("button", { name: "1", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expect(page.locator('iframe[title="Example result"]')).toHaveCount(0);
  }
});

test("Python code blocks load the isolated kernel only on run", async ({ page }) => {
  test.setTimeout(180_000);
  const artifact = {
    version: 2, artifactId: "python-lesson", language: "python", runtime: "pyodide", mode: "console",
    execution: { autoRun: false }, permissions: { edit: false, run: true, handoff: false }, expectedOutput: "42",
    project: { id: "python", name: "Python", packages: [], files: [
      { id: "py", name: "main.py", lang: "js", content: "print(6 * 7)" },
    ] },
  };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio#code=${encoded}`);
  await expect(page.locator('iframe[title="Isolated notebook code execution"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByLabel("Console output")).toContainText("42", { timeout: 140_000 });
  await page.getByRole("button", { name: "Check output" }).click();
  await expect(page.getByLabel("Output checks")).toContainText("Passed");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator('iframe[title="Isolated notebook code execution"]')).toHaveCount(0);
});

test("Compiled source is inspectable without changing the editor", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Inspect compiled source" }).click();
  const panel = page.getByRole("region", { name: "Compiled source" });
  await expect(panel.getByRole("textbox", { name: "Compiled output", exact: true })).toBeVisible({ timeout: 60_000 });
  await panel.getByRole("button", { name: "Authored", exact: true }).click();
  await panel.getByLabel("Source file").selectOption({ label: "styles.css" });
  await expect(panel.getByRole("textbox", { name: "Compiled output" })).toHaveValue(/body|\.card/);
  await panel.getByRole("button", { name: "Compiled", exact: true }).click();
  await panel.getByRole("button", { name: "JS", exact: true }).click();
  await expect(panel.getByRole("textbox", { name: "Compiled output", exact: true })).toHaveAttribute("readonly", "");
  await panel.getByRole("button", { name: "Browser document" }).click();
  await expect(panel.getByRole("textbox", { name: "Compiled output", exact: true })).toHaveValue(/<!doctype html>/i);
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
});

test("Browser CSS processing and CoffeeScript execute in preview", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("CSS reset", { exact: true }).selectOption("normalize");
  await page.getByLabel("Browser prefixes").check();
  const css = await cssEditor(page);
  await css.fill(".card { user-select: none; color: rgb(12, 34, 56); }");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator(".card")).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
  const tabs = page.getByRole("group", { name: "Editor tabs" });
  if (await tabs.isVisible()) {
    await tabs.getByRole("button", { name: "JavaScript", exact: true }).click();
    await expect(tabs.getByRole("button", { name: "JavaScript", exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  const editor = await tabs.isVisible()
    ? page.locator(".cs-playground-editor[data-mobile-active=true] .cm-content")
    : page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "JavaScript", exact: true }) }).locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('document.querySelector(".card").textContent = "Coffee works"');
  await expect(editor).toHaveText('document.querySelector(".card").textContent = "Coffee works"', { useInnerText: true });
  await page.getByLabel("JavaScript preprocessor").selectOption("coffee");
  await expect(page.getByLabel("JavaScript preprocessor")).toHaveValue("coffee");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByText("Coffee works")).toBeVisible({ timeout: 60_000 });
});

test("jQuery template performs its interaction and reports resource loading", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /jQuery interaction/ }).click();
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.getByText("Hello from jQuery.")).toBeVisible({ timeout: 60_000 });
  await preview.getByRole("button", { name: "Toggle message" }).click();
  await expect(preview.getByText("Hello from jQuery.")).toBeHidden();
  await preview.getByRole("button", { name: "Toggle message" }).click();
  await expect(preview.getByText("Hello from jQuery.")).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator(".cs-resource-state").first()).toHaveText("loaded");
});

test("Chart.js template draws a chart in the isolated preview", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Chart.js chart/ }).click();
  const canvas = page.frameLocator('iframe[title="Code Studio Preview"]').locator("canvas#chart");
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => {
    const context = element.getContext("2d");
    if (!context) return false;
    return context.getImageData(0, 0, element.width, element.height).data.some((value, index) => index % 4 === 3 && value > 0);
  }), { timeout: 60_000 }).toBe(true);
});

test("Bootstrap template applies the external button styling", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Bootstrap layout/ }).click();
  const button = page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("button", { name: "Continue" });
  await expect(button).toHaveCSS("background-color", "rgb(13, 110, 253)", { timeout: 60_000 });
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator(".cs-resource-state").first()).toHaveText("loaded");
});

test("React TypeScript template renders and updates state", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /React \+ TypeScript/ }).click();
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.getByRole("heading", { name: "React + TypeScript" })).toBeVisible({ timeout: 60_000 });
  await preview.getByRole("button", { name: "Count: 0" }).click();
  await expect(preview.getByRole("button", { name: "Count: 1" })).toBeVisible();
});

test("Three.js template renders an animated WebGL canvas", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Three.js scene/ }).click();
  const canvas = page.frameLocator('iframe[title="Code Studio Preview"]').locator("#scene canvas");
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.width > 0 && el.height > 0 && Boolean(el.getContext("webgl2"))), { timeout: 60_000 }).toBe(true);
});

test("Failed external resources are reported and can be removed", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("https://example.com/failed-library.js", route => route.abort());
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("New resource URL").fill("https://example.com/failed-library.js");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".cs-resource-state").first()).toHaveText("failed", { timeout: 60_000 });
  await page.getByRole("button", { name: "Remove resource" }).click();
  await expect(page.locator(".cs-resource-state")).toHaveCount(0);
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
});

test("GSAP template animates the preview element", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /GSAP animation/ }).click();
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await preview.getByRole("button", { name: "Animate" }).click();
  await expect.poll(() => preview.locator("#box").evaluate(el => el.getBoundingClientRect().left), { timeout: 60_000 }).toBeGreaterThan(100);
});
