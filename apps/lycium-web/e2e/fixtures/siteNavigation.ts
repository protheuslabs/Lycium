import type { Page } from "@playwright/test";

export async function openSiteSettings(page: Page) {
  const accountMenu = page.getByRole("button", { name: /^Account menu for / });
  if (await accountMenu.count()) {
    await accountMenu.click();
    await page.getByRole("navigation", { name: "Site options", exact: true }).getByRole("link", { name: "Settings", exact: true }).click();
    return;
  }
  await page.goto("/Lycium/settings");
}
