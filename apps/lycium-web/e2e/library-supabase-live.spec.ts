import { expect, test } from "@playwright/test";

test("hosted Library searches, navigates, and renders Lycium-hosted assets", async ({ page }) => {
  test.setTimeout(90_000);
  const publisherRequests: string[] = [];
  const staticLibraryRequests: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.hostname === "louis.pressbooks.pub" || url.hostname === "openbooks.macewan.ca") publisherRequests.push(url.href);
    if (url.pathname.includes("/library-data/")) staticLibraryRequests.push(url.pathname);
  });

  await page.goto("/Lycium/library/");
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("potential energy hydrogen atoms");
  await expect(page.getByText(/full-text matches/)).toBeVisible();
  await expect(page.locator(".library-search-result").filter({ hasText: /Figure 4\.4/ }).first()).toBeVisible();
  await page.locator(".library-search-result > button").filter({ hasText: /Figure 4\.4/ }).first().click();
  await expect(page.getByRole("heading", { name: "4.2 Covalent Bonding" })).toBeVisible();
  await expect(page).toHaveURL(/\/Lycium\/library(?:\/|\?)/);

  await page.getByRole("button", { name: /4\.2 Covalent Bonding/ }).first().click();
  await expect(page.getByRole("heading", { name: /4\.2 Covalent Bonding/ })).toBeVisible();
  const hostedFigure = page.locator(".library-local-figure img").first();
  await expect(hostedFigure).toBeVisible();
  await expect.poll(() => hostedFigure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  const deepLink = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { name: /4\.2 Covalent Bonding/ })).toBeVisible();
  expect(page.url()).toBe(deepLink);
  expect(publisherRequests).toEqual([]);
  expect(staticLibraryRequests).toEqual([]);
});
