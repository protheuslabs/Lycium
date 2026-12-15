import type { Page } from "@playwright/test";

export async function openUtility(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // First-load hydration can outlast a normal assertion; the test's total
  // 30-second budget still applies. Actual assertions keep their own limits.
  await page.locator('.utility-page-workspace[data-utility-ready="true"]').waitFor({ state: "visible" });
}
