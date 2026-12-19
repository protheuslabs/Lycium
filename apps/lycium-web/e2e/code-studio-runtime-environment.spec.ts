import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("runtime panel and agent report the actual browser environment", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Runtime", exact: true }).click();
  const panel = page.getByRole("region", { name: "Runtime capabilities" });
  await expect(panel).toContainText("Node.js runtime: unavailable");
  await panel.getByRole("button", { name: "Close" }).click();
  await grantCodeStudioPermissions(page, ["read"]);
  const result = await page.evaluate(async () => ({ isolated: window.crossOriginIsolated, reply: await window.lyciumCodeStudio!.invoke("runtimeEnvironment", {}) }));
  expect(result.reply).toMatchObject({ ok: true, value: { crossOriginIsolated: result.isolated, nodeRuntimeAvailable: false } });
});
