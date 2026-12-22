import { grantCodeStudioPermissions } from "./code-studio-permissions";
import { expect, test } from "@playwright/test";

test("Code Studio keeps a navigated page during pending auto-run", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { if (window.top === window) localStorage.setItem("lycium.code-studio.playground.preferences.v1", JSON.stringify({debounceMs: 5000})); });
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const proposal = await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    return api?.proposeChanges([
      { path: "index.html", content: '<html><body><h1>Navigation home</h1><a href="./pages/about.html">About</a></body></html>' },
      { path: "pages/about.html", content: '<html><head><title>About</title></head><body><h1>Navigation about</h1><a href="../index.html">Home</a></body></html>' },
    ]);
  });
  expect(proposal).toEqual({ queuedForReview: 2 });
  const review = page.locator(".cp-change-review-panel");
  for (let index = 0; index < 2; index++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const frame = page.frameLocator(".cp-iframe");
  await expect(frame.getByRole("heading", { name: "Navigation home" })).toBeVisible({ timeout: 60_000 });
  await frame.getByRole("link", { name: "About" }).click();
  await expect(frame.getByRole("heading", { name: "Navigation about" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByLabel("Preview path")).toHaveValue("/pages/about.html");
  // Exercise the pending 5-second auto-run after manual Run and navigation.
  await page.waitForTimeout(5500);
  await expect(frame.getByRole("heading", { name: "Navigation about" })).toBeVisible({timeout: 3000});
  await frame.getByRole("link", { name: "Home" }).click();
  await expect(frame.getByRole("heading", { name: "Navigation home" })).toBeVisible({ timeout: 60_000 });
});
