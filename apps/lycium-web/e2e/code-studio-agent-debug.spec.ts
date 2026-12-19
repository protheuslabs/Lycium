import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("agent inspects a real breakpoint only with read and execution grants", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "inspect.js", content: "var n = 4;\nn += 1;\nconsole.log(n);" }));
  const denied = await page.evaluate(() => window.lyciumCodeStudio!.invoke("debugInspect", { path: "inspect.js", line: 2 }));
  expect(denied).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  await grantCodeStudioPermissions(page, ["read"]);
  const result = await page.evaluate(() => window.lyciumCodeStudio!.invoke("debugInspect", { path: "inspect.js", line: 2 }));
  expect(result).toMatchObject({ ok: true, value: { state: "paused", line: 2, scope: { n: "4" } } });
});
