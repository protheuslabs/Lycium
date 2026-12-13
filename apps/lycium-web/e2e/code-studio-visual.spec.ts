import { expect, test } from "@playwright/test";

test("Code Studio workspace stays visually consistent", async ({ page }) => {
  test.skip(process.platform !== "darwin", "Visual baselines are pinned to the macOS runner to keep font rendering consistent.");
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  if ((page.viewportSize()?.width ?? 1280) < 900) {
    await expect(page.locator(".cp-ide")).toHaveScreenshot("code-studio-mobile-editor.png", { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.04, scale: "css" });
    await page.getByRole("button", { name: "Preview & Console" }).click();
  }
  await expect(page.locator(".cp-iframe").contentFrame().getByRole("heading", { name: "Counter" })).toBeVisible();
  if ((page.viewportSize()?.width ?? 1280) >= 900) {
    await expect(page.locator(".cp-ide")).toHaveScreenshot("code-studio-workspace.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.002,
      scale: "css",
    });
  }

  await expect.poll(async () => {
    try {
      return await page.evaluate(async () => {
        const api = (window as Window & { lyciumCodeStudio?: { inspectPreview: (selector?: string) => Promise<Record<string, unknown>> } }).lyciumCodeStudio;
        return await api?.inspectPreview(".card");
      });
    } catch {
      return null;
    }
  }, { timeout: 30_000, intervals: [500, 1_000, 2_000] }).toMatchObject({ tag: "div", classes: ["card"] });

  await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    api?.proposeChanges([
      { path: "index.html", content: "<main><h1>Agent proposal</h1></main>" },
      { path: "agent-preview.js", content: "console.info('agent-created-file');" },
    ]);
  });
  await expect(page.getByRole("region", { name: "Review agent changes" })).toBeVisible();
  await expect(page.locator(".cp-diff-editor")).toBeVisible();
  await page.getByRole("button", { name: "Accept file" }).click();
  await page.getByRole("region", { name: "Review agent changes" }).getByRole("button", { name: "agent-preview.js", exact: true }).click();
  await page.getByRole("button", { name: "Accept file" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator(".cp-iframe").contentFrame().getByRole("heading", { name: "Agent proposal" })).toBeVisible();
  expect(await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { readFile: (path: string) => string | null } }).lyciumCodeStudio;
    return api?.readFile("agent-preview.js");
  })).toBe("console.info('agent-created-file');");
  await page.locator(".cp-iframe").contentFrame().locator("body").evaluate(() => {
    void fetch("http://127.0.0.1:9/unreachable").catch(() => undefined);
  });
  await expect.poll(async () => page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { getNetworkRequests: () => { error?: string }[] } }).lyciumCodeStudio;
    return api?.getNetworkRequests().filter((entry) => entry.error).length ?? 0;
  })).toBeGreaterThan(0);
});
