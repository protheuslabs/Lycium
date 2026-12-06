import { expect, test } from "@playwright/test";

test("deployed Library opens, navigates, searches, and cites the stored OpenStax original PDF", async ({ page }) => {
  test.setTimeout(120_000);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const deployedUrl = process.env.LYCIUM_DEPLOYED_LIBRARY_URL;
  expect(supabaseUrl, "The live Library verification requires the Supabase project URL").toBeTruthy();
  expect(publishableKey, "The live Library verification requires the Supabase publishable key").toBeTruthy();
  expect(deployedUrl, "Set LYCIUM_DEPLOYED_LIBRARY_URL to the deployed Library URL").toBeTruthy();
  const headers = { apikey: publishableKey!, Authorization: `Bearer ${publishableKey}` };
  const publicationId = "openstax-chemistry-2015";

  const publicationResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_publications`, {
    params: { select: "id,title,status,license", id: `eq.${publicationId}` }, headers,
  });
  expect(publicationResponse.status()).toBe(200);
  const publications = await publicationResponse.json() as Array<{ id: string; title: string; status: string; license: { identifier: string } }>;
  expect(publications).toHaveLength(1);
  expect(publications[0]).toMatchObject({ title: "Chemistry (OpenStax)", status: "published", license: { identifier: "CC-BY-4.0" } });

  const editionResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_editions`, {
    params: { select: "id,page_count,status", publication_id: `eq.${publicationId}`, status: "eq.published" }, headers,
  });
  expect(editionResponse.status()).toBe(200);
  const editions = await editionResponse.json() as Array<{ id: string; page_count: number; status: string }>;
  expect(editions).toHaveLength(1);
  expect(editions[0]?.page_count).toBe(1393);
  const editionId = editions[0]!.id;

  const representativeQueries = [
    { query: "meteorite found central Indiana", expectedPage: 93, pageText: "meteorite found in central Indiana" },
    { query: "ideal gas law", expectedPage: 487, pageText: "ideal gas law" },
    { query: "limiting reactants", expectedPage: 210, pageText: "limiting reactant" },
    { query: "electron configuration", expectedPage: 330, pageText: "electron configuration" },
  ];
  for (const item of representativeQueries) {
    const searchResponse = await page.request.post(`${supabaseUrl}/rest/v1/rpc/search_library`, {
      headers,
      data: {
        p_query: item.query,
        p_publication_id: publicationId,
        p_edition_id: editionId,
        p_include_historical: false,
        p_result_limit: 1,
        p_result_offset: 0,
      },
    });
    expect(searchResponse.status(), `Hosted source search for ${item.query}`).toBe(200);
    const hits = await searchResponse.json() as Array<{ passage: { source_page: number; passage_text: string }; node: { title: string }; publication: { id: string }; edition: { id: string } }>;
    expect(hits[0]).toMatchObject({ publication: { id: publicationId }, edition: { id: editionId }, passage: { source_page: item.expectedPage } });
    expect(`${hits[0]?.node.title ?? ""} ${hits[0]?.passage.passage_text ?? ""}`.toLowerCase()).toContain(item.query.split(" ")[0]!);
  }

  const nodeResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_content_nodes`, {
    params: { select: "id,title,source_page", edition_id: `eq.${editionId}`, order: "sort_order.asc", limit: "1" }, headers,
  });
  expect(nodeResponse.status()).toBe(200);
  const nodes = await nodeResponse.json() as Array<{ id: string; title: string; source_page: number }>;
  expect(nodes.length).toBeGreaterThan(0);
  expect(nodes[0]?.source_page).toBeGreaterThan(0);

  const passageResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_passages`, {
    params: { select: "id", edition_id: `eq.${editionId}`, status: "eq.published", limit: "1" },
    headers: { ...headers, Prefer: "count=exact", Range: "0-0" },
  });
  expect(passageResponse.status(), "A one-row PostgREST range query returns partial content").toBe(206);
  expect(passageResponse.headers()["content-range"]).toMatch(/^0-0\//);
  const passageCount = Number(passageResponse.headers()["content-range"]?.split("/")[1]);
  expect(passageCount).toBeGreaterThan(1000);

  const assetResponse = await page.request.get(`${supabaseUrl}/rest/v1/library_assets`, {
    params: { select: "storage_bucket,storage_path,content_sha256,file_size_bytes,access_level", edition_id: `eq.${editionId}`, asset_kind: "eq.original-document" }, headers,
  });
  expect(assetResponse.status()).toBe(200);
  const assets = await assetResponse.json() as Array<{ storage_bucket: string; storage_path: string; content_sha256: string; file_size_bytes: number; access_level: string }>;
  expect(assets).toHaveLength(1);
  expect(assets[0]).toMatchObject({ storage_bucket: "library-public", access_level: "public", file_size_bytes: 42_160_930, content_sha256: "a2637ddf9f3a89f568bfc0af9b9b1f99a02e2ecd811009148145c9fc81bd730f" });
  const pdfUrl = `${supabaseUrl}/storage/v1/object/public/${assets[0]!.storage_bucket}/${assets[0]!.storage_path}`;
  const pdfRange = await page.request.get(pdfUrl, { headers: { Range: "bytes=0-1023" } });
  expect(pdfRange.status(), "Anonymous users must be able to range-read the stored original PDF").toBe(206);
  expect(pdfRange.headers()["content-type"]).toContain("application/pdf");
  expect((await pdfRange.body()).byteLength).toBe(1024);

  const publisherRequests: string[] = [];
  const staticDataRequests: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.hostname === "openstax.org" || url.hostname === "openlibrary-repo.ecampusontario.ca") publisherRequests.push(url.href);
    if (url.pathname.includes("/library-data/")) staticDataRequests.push(url.pathname);
  });

  await page.goto(deployedUrl!);
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open Chemistry (OpenStax)" }).click();
  const reader = page.getByRole("region", { name: "Original PDF: Chemistry (OpenStax)" });
  await expect(reader).toBeVisible();
  const pageInput = page.getByRole("spinbutton", { name: "PDF page number" });
  await expect(pageInput).toHaveValue("1");
  await expect.poll(() => reader.locator(".library-pdf-text-layer").evaluate(element => element.textContent ?? "")).toContain("Chemistry");

  await pageInput.fill("2");
  await pageInput.press("Enter");
  await expect(pageInput).toHaveValue("2");
  await expect.poll(() => reader.locator(".library-pdf-text-layer").evaluate(element => element.textContent ?? "")).toContain("Download for free at");
  await reader.getByRole("button", { name: "Zoom in original PDF" }).click();
  await expect(reader.getByRole("combobox", { name: "PDF sizing" })).toHaveValue("custom");
  await expect(reader.getByLabel("PDF zoom percentage")).toBeVisible();

  const chapterTwo = page.getByRole("button", { name: "Chapter 2. Atoms, Molecules, and Ions", exact: true });
  await chapterTwo.click();
  await expect(pageInput).toHaveValue("76");
  await expect.poll(() => reader.locator(".library-pdf-text-layer").evaluate(element => element.textContent ?? "")).toContain("Early Ideas in Atomic Theory");

  const librarySearch = page.getByRole("textbox", { name: "Search this book" });
  for (const item of representativeQueries) {
    await librarySearch.fill(item.query);
    const sourceLink = page.locator(".library-search-pdf-link", { hasText: `PDF p. ${item.expectedPage}` });
    await expect(sourceLink).toBeVisible();
    await sourceLink.click();
    await expect(pageInput).toHaveValue(String(item.expectedPage));
    await expect.poll(() => reader.locator(".library-pdf-text-layer").evaluate(element => (element.textContent ?? "").toLowerCase())).toContain(item.pageText);
  }
  expect(publisherRequests).toEqual([]);
  expect(staticDataRequests).toEqual([]);
});
