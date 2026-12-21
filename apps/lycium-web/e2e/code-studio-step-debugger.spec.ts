import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("isolated debugger suspends, steps and inspects scope", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  const written = await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "debug-example.js", content: "var count = 2;\ncount += 3;\nconsole.log(count);"
  }));
  expect(written.ok).toBe(true);
  await page.getByRole("button", { name: "JS Debugger", exact: true }).click();
  const panel = page.getByRole("region", { name: "JavaScript step debugger" });
  await panel.getByLabel("Source").selectOption("debug-example.js");
  await panel.getByLabel("Breakpoint lines").fill("1");
  await panel.getByRole("button", { name: "Start debugging" }).click();
  await expect(panel.getByRole("status")).toContainText("Line 1");
  await panel.getByRole("button", { name: "Step over" }).click();
  await expect(panel.getByRole("status")).toContainText("Line 2");
  await expect(panel.locator("pre").first()).toContainText('"count": "2"');
  await panel.getByRole("button", { name: "Step over" }).click();
  await expect(panel.getByRole("status")).toContainText("Line 3");
  await expect(panel.locator("pre").first()).toContainText('"count": "5"');
  await panel.getByRole("button", { name: "Continue" }).click();
  await expect(panel.getByRole("status")).toContainText("finished");
  await expect(panel.locator("pre").last()).toContainText("5");
  await panel.getByRole("button", { name: "Stop" }).click();
});
