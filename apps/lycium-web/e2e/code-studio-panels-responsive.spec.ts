import { expect, test } from "@playwright/test";

test("dockable IDE panels stay usable from 200 to 900px and in short layouts", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.clear());
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00.000Z"));
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();

  const preview = page.frameLocator(".cp-iframe");
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(page.getByRole("log", { name: "Build events" })).toContainText("Build completed");
  await page.locator(".cp-debug-console").getByRole("textbox", { name: "Debug Console input" }).fill("console.warn('responsive-marker'); ({ answer: 42 })");
  const commandInput = page.getByRole("textbox", { name: "Debug Console input" });
  await commandInput.press("Enter");
  const consolePanel = page.locator(".cp-debug-console");
  await expect(consolePanel).toContainText("responsive-marker");
  await expect(consolePanel).toContainText("Object · 1 keys");
  await consolePanel.getByText("Object · 1 keys").click();
  await expect(consolePanel).toContainText('"answer": 42');
  await commandInput.focus();
  await commandInput.press("ArrowUp");
  await expect(commandInput).toHaveValue("console.warn('responsive-marker'); ({ answer: 42 })");

  await page.getByRole("combobox", { name: "Workspace layout" }).selectOption("debugging");
  await expect(page.locator(".cp-problems-panel")).toBeVisible();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Network Inspector/ }).click();
  await expect(page.locator(".cp-network-panel")).toBeVisible();
  await preview.locator("body").evaluate(() => { void fetch("http://127.0.0.1:9/panel-check").catch(() => undefined); });
  await expect.poll(() => page.locator(".cp-network-panel").textContent()).toContain("127.0.0.1:9");
  await page.getByRole("button", { name: "Terminal", exact: true }).click();
  await expect(page.locator(".cs-terminal")).toBeVisible();

  const targets = [
    ["console", "Debug Console", page.locator(".cp-debug-console")],
    ["build", "Build Output", page.locator(".cp-build-output")],
    ["preview", "Preview", page.locator(".cp-right-pane")],
    ["problems", "Problems", page.locator(".cp-problems-panel")],
    ["network", "Network Inspector", page.locator(".cp-network-panel")],
    ["terminal", "Terminal", page.locator(".cs-terminal")],
    ["explorer", "Explorer", page.locator(".cp-explorer")],
  ] as const;

  for (const [name, tabName, panel] of targets) {
    await page.getByRole("tab", { name: tabName, exact: true }).click();
    await expect(panel).toBeVisible();
    const dockContainer = panel.locator("xpath=..");
    for (const width of [200, 300, 400, 600, 900]) {
      await dockContainer.evaluate((element, size) => {
        const container = element as HTMLElement;
        if (!container.dataset.e2eOriginalSize) container.dataset.e2eOriginalSize = JSON.stringify({ width: container.style.width, height: container.style.height, minWidth: container.style.minWidth, maxWidth: container.style.maxWidth });
        container.style.width = `${size}px`;
        container.style.minWidth = "0";
        container.style.maxWidth = "none";
      }, width);
      await expect.poll(() => panel.evaluate((element) => element.clientWidth)).toBe(width);
      const toolbar = panel.locator(".cs-panel-toolbar").first();
      if (await toolbar.count()) {
        const { overflow, verticalOverflow } = await toolbar.evaluate((element) => ({ overflow: element.scrollWidth - element.clientWidth, verticalOverflow: element.scrollHeight - element.clientHeight }));
        expect(overflow, `${name} toolbar overflow at ${width}px`).toBeLessThanOrEqual(1);
        expect(verticalOverflow, `${name} toolbar should not wrap at ${width}px`).toBeLessThanOrEqual(1);
      }
      const panelOverflowAtWidth = await panel.evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(panelOverflowAtWidth, `${name} content overflow at ${width}px`).toBeLessThanOrEqual(1);
      if (name === "console") {
        await expect(commandInput).toBeVisible();
        const replOverflow = await panel.locator(".cp-console-repl").evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(replOverflow, `console prompt overflow at ${width}px`).toBeLessThanOrEqual(1);
        const promptVisibility = await panel.evaluate((element) => {
          const panelBounds = element.getBoundingClientRect();
          const promptBounds = element.querySelector(".cp-console-repl")!.getBoundingClientRect();
          return { panelBottom: panelBounds.bottom, promptBottom: promptBounds.bottom, promptTop: promptBounds.top, panelTop: panelBounds.top };
        });
        expect(promptVisibility.promptTop).toBeGreaterThanOrEqual(promptVisibility.panelTop);
        expect(promptVisibility.promptBottom).toBeLessThanOrEqual(promptVisibility.panelBottom + 1);
      }
      if (process.platform === "darwin" && test.info().project.name === "chromium" && ([200, 400].includes(width) || (name === "console" && width === 600) || (name === "console" && width === 300))) {
        await expect(panel).toHaveScreenshot(`code-studio-${name}-${width}px.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.025, scale: "css", ...(name === "build" ? { mask: [panel.locator(".cp-build-log")] } : {}) });
      }
    }
    await dockContainer.evaluate((element) => { const container = element as HTMLElement; container.style.width = "360px"; container.style.height = "150px"; });
    await expect.poll(() => panel.evaluate((element) => element.clientHeight), { message: `${name} should fill the short panel` }).toBe(150);
    const panelOverflow = await panel.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(panelOverflow, `${name} content should not force horizontal overflow in a short panel`).toBeLessThanOrEqual(1);
    if (name === "console") await expect(commandInput).toBeVisible();
    if (name === "build") {
      expect(await panel.getByRole("log", { name: "Build events" }).evaluate(element => element.clientHeight)).toBeGreaterThan(60);
      await panel.locator('summary[aria-label="Build output settings and actions"]').click();
      await panel.getByRole("button", { name: "Show build diagnostics" }).click();
      await expect(panel.getByText("Inspect build dependency graph")).toBeVisible();
      await expect(panel.getByText("Multiple entry builds")).toBeVisible();
      await expect(panel.getByText(/Execution history/)).toBeVisible();
      await panel.getByRole("button", { name: "Close build diagnostics" }).click();
      await expect(panel.getByText("Inspect build dependency graph")).toBeHidden();
      await expect(panel.getByRole("log", { name: "Build events" })).toBeVisible();
    }
    await dockContainer.evaluate((element) => {
      const container = element as HTMLElement;
      const original = JSON.parse(container.dataset.e2eOriginalSize ?? "{}") as Record<string, string>;
      for (const [property, value] of Object.entries(original)) {
        const cssProperty = property.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
        if (value) container.style.setProperty(cssProperty, value);
        else container.style.removeProperty(cssProperty);
      }
      delete container.dataset.e2eOriginalSize;
    });
  }

  await page.getByRole("combobox", { name: "Workspace layout" }).selectOption("default-development");
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(mobileOverflow, "mobile workspace should not create page-level horizontal scrolling").toBeLessThanOrEqual(1);
  await expect(consolePanel).toBeVisible();
  await expect(commandInput).toBeVisible();
});
