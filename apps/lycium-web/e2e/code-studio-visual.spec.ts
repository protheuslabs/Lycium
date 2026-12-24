import { grantCodeStudioPermissions } from "./code-studio-permissions";
import { expect, test } from "@playwright/test";

test.use({ timezoneId: "UTC" });

test("Code Studio workspace stays visually consistent", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-audio-capture", "Audio capture uses the same desktop visual baseline.");
  test.skip(process.platform !== "darwin", "Visual baselines are pinned to the macOS runner to keep font rendering consistent.");
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date("2026-12-13T10:00:00.000Z"));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await page.mouse.move(0, 0);
  if ((page.viewportSize()?.width ?? 1280) < 900) {
    await expect(page.locator(".cp-ide")).toHaveScreenshot("code-studio-mobile-editor.png", { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.04, scale: "css" });
    await page.getByRole("tab", { name: "Preview", exact: true }).click();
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

  await grantCodeStudioPermissions(page, ["read", "write"]);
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

  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    api?.proposeChanges([
      { path: "index.html", content: "<main><h1>Agent proposal</h1></main>" },
      { path: "agent-preview.js", content: "console.info('agent-created-file');" },
    ]);
  });
  const reviewPanel = page.locator(".cp-change-review-panel");
  await expect(reviewPanel).toBeVisible();
  await expect(page.locator(".cp-diff-editor")).toBeVisible();
  await page.getByRole("button", { name: "Accept file" }).click();
  await reviewPanel.getByRole("button", { name: "agent-preview.js", exact: true }).click();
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

test("file action controls align to the row and own their hover highlight", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();

  const row = page.locator(".cp-file-row").filter({ has: page.getByRole("button", { name: "styles.css", exact: true }) });
  const fileButton = row.locator(".cp-file-btn");
  const actionsButton = row.locator(".cp-file-actions-trigger");
  const alignment = await row.evaluate((element) => {
    const rowBox = element.getBoundingClientRect();
    const buttonBox = element.querySelector(".cp-file-actions-trigger")!.getBoundingClientRect();
    return Math.abs((rowBox.top + rowBox.height / 2) - (buttonBox.top + buttonBox.height / 2));
  });
  expect(alignment).toBeLessThanOrEqual(1);

  await fileButton.hover();
  await expect(fileButton).toHaveCSS("background-color", "rgb(29, 29, 29)");
  await actionsButton.hover();
  await expect(actionsButton).toHaveCSS("background-color", "rgb(48, 54, 64)");
  await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await actionsButton.click();
  await expect(page.getByRole("group", { name: "Actions for styles.css" })).toContainText("Download");
});
