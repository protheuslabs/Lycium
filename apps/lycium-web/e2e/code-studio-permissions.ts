import type { Page } from "@playwright/test";
export async function grantCodeStudioPermissions(page: Page, permissions: string[]) {
  await page.getByRole("button", { name: "Runtime", exact: true }).click();
  const group = page.getByRole("group", { name: "Agent permissions for this project" });
  for (const permission of permissions) await group.getByRole("checkbox", { name: permission, exact: true }).check();
  await page.getByRole("region", { name: "Runtime capabilities" }).getByRole("button", { name: "Close" }).click();
}
