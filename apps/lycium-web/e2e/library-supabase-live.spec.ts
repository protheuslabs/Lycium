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
  await page.getByRole("button", { name: "Open General Chemistry" }).click();
  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();

  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("iodine mass number");
  await expect(page.getByText(/full-text matches/)).toBeVisible();
  await expect(page.getByText(/number of neutrons is 74/).first()).toBeVisible();
  await page.getByRole("button", { name: /2\.3 Atomic Structure and Symbolism/ }).first().click();
  await expect(page.getByRole("heading", { name: "2.3 Atomic Structure and Symbolism" })).toBeVisible();
  await expect(page).toHaveURL(/\/Lycium\/library\//);

  await page.getByRole("button", { name: /2\.4 Chemical Formulas/ }).first().click();
  await expect(page.getByRole("heading", { name: /2\.4 Chemical Formulas/ })).toBeVisible();
  const hostedFigure = page.locator(".library-reading-pane img").first();
  await expect(hostedFigure).toBeVisible();
  await expect.poll(() => hostedFigure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  const deepLink = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { name: /2\.4 Chemical Formulas/ })).toBeVisible();
  expect(page.url()).toBe(deepLink);
  expect(publisherRequests).toEqual([]);
  expect(staticLibraryRequests).toEqual([]);
});
