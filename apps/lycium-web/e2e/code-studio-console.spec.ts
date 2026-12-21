import { expect, test } from "@playwright/test";

test("preview exposes browser performance events", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Network Inspector/ }).click();
  const events = page.getByText(/Runtime performance events/);
  await expect(events).toBeVisible();
  await events.click();
  await expect(page.getByText(/Browser-observed navigation/)).toBeVisible();
});

test("preview console evaluates expressions and rejected promises", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByLabel("Workspace layout").selectOption("debugging");
  await expect(page.frameLocator(".cp-iframe").getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  const input = page.getByLabel("Debug Console input");
  await input.fill("6 * 7");
  await input.press("Enter");
  const log = page.getByRole("log", { name: "Preview console messages" });
  await expect(log).toContainText("42");
  await input.fill('Promise.reject(new Error("console rejection marker"))');
  await input.press("Enter");
  await expect(log).toContainText("console rejection marker");
  await input.press("ArrowUp");
  await expect(input).toHaveValue(/console rejection marker/);
  await page.getByRole("button", { name: "Clear console" }).click();
  await expect(log).not.toContainText("console rejection marker");
});

test("preview console throttles excessive output and remains usable", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByLabel("Workspace layout").selectOption("debugging");
  await expect(page.frameLocator(".cp-iframe").getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  const input = page.getByLabel("Debug Console input");
  await input.fill('for (let i = 0; i < 150; i++) console.log("flood", i)');
  await input.press("Enter");
  const log = page.getByRole("log", { name: "Preview console messages" });
  await expect(log).toContainText("Console output throttled");
  await page.getByRole("button", { name: "Clear console" }).click();
  await expect(log).not.toContainText("flood");
});
