import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("agent retrieves TypeScript symbol information without write permission", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "agent-types.ts", content: "export const answer = 42;" }));
  await page.getByRole("button", { name: "Runtime", exact: true }).click();
  await page.getByRole("group", { name: "Agent permissions for this project" }).getByRole("checkbox", { name: "write", exact: true }).uncheck();
  await page.getByRole("region", { name: "Runtime capabilities" }).getByRole("button", { name: "Close" }).click();
  const reply = await page.evaluate(() => window.lyciumCodeStudio!.invoke("languageQuery", { path: "agent-types.ts", offset: 13, kind: "hover" }));
  expect(reply).toMatchObject({ ok: true, value: { hover: expect.stringContaining("answer") } });
  const denied = await page.evaluate(() => window.lyciumCodeStudio!.invoke("languageQuery", { path: "agent-types.ts", offset: 13, kind: "rename" }));
  expect(denied).toMatchObject({ ok: false });
});
