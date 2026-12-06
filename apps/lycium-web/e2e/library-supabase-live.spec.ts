import { expect, test } from "@playwright/test";

test("hosted Library searches, navigates, and renders Lycium-hosted assets", async ({ page }) => {
  test.skip(process.env.NEXT_PUBLIC_LYCIUM_LIBRARY_SOURCE !== "supabase", "Runs in the hosted Library import workflow.");
  test.setTimeout(90_000);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  expect(supabaseUrl, "Hosted Library verification requires the Supabase project URL").toBeTruthy();
  expect(publishableKey, "Hosted Library verification requires the Supabase publishable key").toBeTruthy();
  const nodeResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_content_nodes`, {
    params: {
      select: "id,edition_id,parent_node_id,stable_anchor,title,kind,sort_order,source_url,content_path,attribution,license,blocks",
      id: "eq.louis-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4-section-4-2",
    },
    headers: { apikey: publishableKey!, Authorization: `Bearer ${publishableKey}`, Accept: "application/json", "Range-Unit": "items", Range: "0-499" },
  });
  const nodeResponseBody = await nodeResponse.text();
  expect(nodeResponse.status(), `Public section query failed: ${nodeResponseBody}`).toBe(200);
  const sectionRows = JSON.parse(nodeResponseBody) as Array<{ blocks?: unknown[] }>;
  expect(sectionRows[0]?.blocks?.length, "The published section must expose its normalized content blocks to public readers").toBeGreaterThan(0);
  const readerSectionResponses: Array<{ status: number; blockCount: number }> = [];
  page.on("response", async response => {
    const url = new URL(response.url());
    if (url.pathname.endsWith("/rest/v1/library_content_nodes") && url.searchParams.get("id") === "eq.louis-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4-section-4-2") {
      try {
        const rows = await response.json() as Array<{ blocks?: unknown[] }>;
        readerSectionResponses.push({ status: response.status(), blockCount: rows[0]?.blocks?.length ?? 0 });
      } catch { readerSectionResponses.push({ status: response.status(), blockCount: 0 }); }
    }
  });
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
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible();
  const firstSearchResult = page.locator(".library-search-result > button").first();
  await expect(firstSearchResult).toBeVisible();
  await firstSearchResult.click();
  await expect(page.getByRole("heading", { name: "4.2 Covalent Bonding" })).toBeVisible();
  await expect.poll(() => readerSectionResponses.length).toBeGreaterThan(0);
  expect(readerSectionResponses.at(-1), "Reader must fetch public section blocks from Supabase").toMatchObject({ status: 200, blockCount: expect.any(Number) });
  expect(readerSectionResponses.at(-1)!.blockCount).toBeGreaterThan(0);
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
