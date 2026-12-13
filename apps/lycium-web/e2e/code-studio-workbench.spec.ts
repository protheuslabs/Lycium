import { expect, test } from "@playwright/test";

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
