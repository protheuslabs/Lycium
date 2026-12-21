import { grantCodeStudioPermissions } from "./code-studio-permissions";
import { expect, test } from "@playwright/test";

test("keyboard users can leave the code editor with Tab", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Tab: Move focus" }).first()).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await expect(editor).not.toBeFocused();
});

test("inline HTML modules resolve nested project imports", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const proposal = await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    return api?.proposeChanges([
      { path: "index.html", content: '<body><script type="module">import { value } from "./src/value.js"; document.body.dataset.result = value;</script></body>' },
      { path: "src/value.js", content: 'export const value = "nested-ready";' },
    ]);
  });
  expect(proposal).toEqual({ queuedForReview: 2 });
  const review = page.locator(".cp-change-review-panel");
  for (let index = 0; index < 2; index++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator(".cp-iframe").locator("body")).toHaveAttribute("data-result", "nested-ready", { timeout: 60_000 });
});

test("multiple local module scripts run in the same preview", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const proposal = await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    return api?.proposeChanges([
      { path: "index.html", content: '<body><h1>Modules</h1><script type="module" src="./first.js"></script><script type="module" src="./second.js"></script></body>' },
      { path: "first.js", content: 'document.body.dataset.first = "ready";' },
      { path: "second.js", content: 'document.body.dataset.second = "ready";' },
    ]);
  });
  expect(proposal).toEqual({ queuedForReview: 3 });
  const review = page.locator(".cp-change-review-panel");
  for (let index = 0; index < 3; index++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const body = page.frameLocator(".cp-iframe").locator("body");
  await expect(body).toHaveAttribute("data-first", "ready", { timeout: 60_000 });
  await expect(body).toHaveAttribute("data-second", "ready", { timeout: 60_000 });
});

test("selected preview survives moving its folder and deleting the page", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "pages" });
    await api.proposeChanges([
      { path: "index.html", content: '<body><a href="./pages/about.html">About</a></body>' },
      { path: "pages/about.html", content: "<body><h1>Selected page</h1></body>" },
    ]);
  });
  const review = page.locator(".cp-change-review-panel");
  for (let i = 0; i < 2; i++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Open Explorer" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const frame = page.frameLocator(".cp-iframe");
  await frame.getByRole("link", { name: "About" }).click();
  await expect(frame.getByRole("heading", { name: "Selected page" })).toBeVisible();
  await page.getByRole("button", { name: "Folder actions for pages" }).click();
  page.once("dialog", dialog => dialog.accept("renamed"));
  await page.getByRole("group", { name: "Actions for pages" }).getByRole("button", { name: "Rename" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(frame.getByRole("heading", { name: "Selected page" })).toBeVisible();
  await page.getByRole("button", { name: "File actions for renamed/about.html" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("group", { name: "Actions for renamed/about.html" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(frame.getByRole("link", { name: "About" })).toBeVisible();
});

test("Code Studio navigates between imported local HTML documents", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const proposal = await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    return api?.proposeChanges([
      { path: "index.html", content: '<html><body><h1>Navigation home</h1><a href="./pages/about.html">About</a></body></html>' },
      { path: "pages/about.html", content: '<html><head><title>About</title></head><body><h1>Navigation about</h1><a href="../index.html">Home</a></body></html>' },
    ]);
  });
  expect(proposal).toEqual({ queuedForReview: 2 });
  const review = page.locator(".cp-change-review-panel");
  for (let index = 0; index < 2; index++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const frame = page.frameLocator(".cp-iframe");
  await expect(frame.getByRole("heading", { name: "Navigation home" })).toBeVisible({ timeout: 60_000 });
  await frame.getByRole("link", { name: "About" }).click();
  await expect(frame.getByRole("heading", { name: "Navigation about" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByLabel("Preview path")).toHaveValue("/pages/about.html");
  await frame.getByRole("link", { name: "Home" }).click();
  await expect(frame.getByRole("heading", { name: "Navigation home" })).toBeVisible({ timeout: 60_000 });
});

test("Code Studio preserves a live preview across workspace changes and runs real project-file commands", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    if (sessionStorage.getItem("lycium-code-studio-test-clean") === "1") return;
    localStorage.clear();
    sessionStorage.setItem("lycium-code-studio-test-clean", "1");
  });
  const workerResponse = page.waitForResponse((response) => response.url().includes("/Lycium/code-studio/typecheck-worker.js"));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  expect((await workerResponse).status()).toBe(200);
  const buildOutput = page.locator(".cp-build-output");
  const starter = page.getByRole("button", { name: /Interactive Counter/ });
  await expect.poll(() => starter.evaluate((button) => {
    const bounds = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
  })).toBe(true);
  await starter.click();
  await expect(buildOutput).toContainText("Building Untitled Project");
  await expect(buildOutput).toContainText("Build completed");

  const preview = page.frameLocator(".cp-iframe");
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(page.getByRole("log", { name: "Preview console messages" })).toContainText("Counter initialized");
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();

  await page.getByLabel("Workspace layout").selectOption("debugging");
  await expect(page.locator(".cp-problems-panel")).toBeVisible();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();

  await page.getByLabel("Workspace layout").selectOption("multiple-editors");
  await expect(page.getByText("Editor A", { exact: true })).toBeVisible();
  await expect(page.getByText("Editor B", { exact: true })).toBeVisible();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await expect(page.locator(".cp-file-row")).toHaveCount(3);

  await page.getByRole("button", { name: "Terminal", exact: true }).click();
  const terminal = page.getByRole("application", { name: "Terminal session Terminal 1" });
  await expect(terminal).toBeVisible();
  const input = terminal.locator(".xterm-helper-textarea");
  await input.click();
  await input.pressSequentially("mkdir e2e-dir");
  await input.press("Enter");
  await expect(page.getByRole("treeitem", { name: /e2e-dir/ })).toBeVisible();
  await input.pressSequentially("touch e2e-dir/created.js");
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "created.js", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "New terminal session" }).click();
  await expect(page.getByRole("tab", { name: /Terminal 2/ })).toBeVisible();
  await page.getByRole("button", { name: "Split terminal" }).click();
  await expect(page.locator(".cs-terminal-surface-grid.is-split")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Workspace layout")).toHaveValue("custom");
  await expect(page.getByRole("tab", { name: "Terminal 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "created.js", exact: true })).toBeVisible();
});

test("Code Studio runs a conventional multi-file React project in its browser WASM compiler", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { if (window.top === window) localStorage.clear(); });
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /React \+ TypeScript/ }).click();
  await expect(page.locator(".cp-build-output")).toContainText("Build completed", { timeout: 60_000 });
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const api = page.evaluate(() => {
    const codeStudio = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    return codeStudio?.proposeChanges([
      { path: "index.html", content: '<!doctype html><html><head><title>Bundled project</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>' },
      { path: "src/main.tsx", content: 'import { createRoot } from "react-dom/client"; import { App } from "./components/App"; import "./styles.css"; createRoot(document.getElementById("root")!).render(<App />);' },
      { path: "src/components/App.tsx", content: 'import message from "../message.json"; import logo from "../logo.svg"; export function App() { return <main><h1>{message.title}</h1><img alt="Bundled logo" src={logo} /><button onClick={() => console.log("nested component ran")}>Run nested component</button><button onClick={() => { throw new Error("source-map-runtime-marker"); }}>Trigger mapped error</button></main>; }' },
      { path: "src/message.json", content: '{"title":"Nested project bundle works"}' },
      { path: "src/logo.svg", content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="royalblue"/></svg>' },
      { path: "src/styles.css", content: 'main { color: rebeccapurple; padding: 16px }' },
      { path: "package.json", content: '{"dependencies":{"react":"19.2.0","react-dom":"19.2.0"}}' },
    ]);
  });
  expect(await api).toEqual({ queuedForReview: 7 });
  const review = page.locator(".cp-change-review-panel");
  await expect(review).toBeVisible();
  for (let index = 0; index < 7; index += 1) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator(".cp-build-output")).toContainText("Build completed", { timeout: 60_000 });
  const preview = page.locator(".cp-iframe").contentFrame();
  await expect(preview.getByRole("heading", { name: "Nested project bundle works" })).toBeVisible({ timeout: 60_000 });
  await expect(preview.getByRole("img", { name: "Bundled logo" })).toBeVisible();
  await expect(preview.locator("main")).toHaveCSS("color", "rgb(102, 51, 153)");
  await preview.getByRole("button", { name: "Run nested component" }).click();
  await expect(page.getByRole("log", { name: "Preview console messages" })).toContainText("nested component ran");
  await preview.getByRole("button", { name: "Trigger mapped error" }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await expect.poll(() => page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { getConsole: () => { fileName?: string; line?: number; column?: number; text: string }[] } }).lyciumCodeStudio;
    return api?.getConsole().find((entry) => entry.text.includes("source-map-runtime-marker"));
  })).toMatchObject({ fileName: "src/components/App.tsx", line: 1, column: expect.any(Number) });
  await expect(page.getByRole("button", { name: /src\/components\/App\.tsx:1:/ }).first()).toBeVisible();
});

test("stopping Code Studio removes the running preview and restarting creates a fresh one", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  const frame = page.frameLocator(".cp-iframe");
  await expect(frame.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  await frame.getByRole("button", { name: "+", exact: true }).click();
  await expect(frame.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Stop Preview", exact: true }).click();
  await expect(page.locator(".cp-iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Run preview", exact: true }).click();
  await expect(frame.getByText("0", { exact: true })).toBeVisible({ timeout: 60_000 });
});
