import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

test("licensed original PDF mode is local, selectable, paginated, and zoomable", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "PDF.js browser workflow runs once in Chromium.");
  test.setTimeout(60_000);
  const fixture = await readFile(fileURLToPath(new URL("../../../scripts/library/fixtures/library-reader-fixture.pdf", import.meta.url)));
  await page.route("**/library-data/manifest.json", async route => {
    const response = await route.fetch();
    const manifest = await response.json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === publication.editionIds[0]);
    edition.originalDocumentPath = "test-fixtures/library-reader-fixture.pdf";
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(manifest) });
  });
  await page.route("**/library-data/editions/*/sections/*.json", async route => {
    const response = await route.fetch();
    const shard = await response.json();
    for (const block of shard.blocks ?? []) if (block.sourcePage) block.sourcePage = 2;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(shard) });
  });
  await page.route("**/library-data/editions/*/search-index.json", async route => {
    const response = await route.fetch();
    const index = await response.json();
    for (const passage of index.passages ?? []) if (passage.sourcePage) passage.sourcePage = 2;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(index) });
  });
  await page.route("**/library-data/test-fixtures/library-reader-fixture.pdf", route => route.fulfill({ status: 200, contentType: "application/pdf", body: fixture }));
  await page.goto("/Lycium/library/?view=catalog");
  await page.getByRole("button", { name: "Book info for General Chemistry" }).click();
  await page.getByRole("dialog", { name: "About General Chemistry" }).getByRole("button", { name: "Read in Lycium" }).click();
  await page.getByRole("button", { name: "Original PDF", exact: true }).click();
  await expect(page.getByRole("region", { name: "Original PDF: General Chemistry" })).toBeVisible();
  await expect(page.getByText("Lycium Library PDF viewer fixture").first()).toBeVisible();
  const textLayer = page.locator(".library-pdf-text-layer").first();
  await expect(textLayer.getByText("Selectable source text").first()).toBeAttached();
  await expect(page.locator(".library-pdf-page[data-pdf-page]")).toHaveCount(2);
  await expect.poll(() => page.locator('.library-pdf-page[data-pdf-page="2"] canvas').count()).toBe(1);
  await expect.poll(() => page.locator(".library-pdf-frame").evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  await page.locator(".library-pdf-frame").evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("2");
  await expect(page.getByText("Second page of the licensed test fixture")).toBeVisible();
  await page.locator(".library-pdf-frame").evaluate(node => { node.scrollTop = 0; });
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("1");
  await textLayer.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node.querySelector("span")!);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
  });
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString() ?? "")).not.toBe("");
  await page.getByRole("spinbutton", { name: "PDF page number" }).fill("2");
  await expect(page.getByText("Second page of the licensed test fixture")).toBeVisible();
  const pdfFrame = page.getByRole("region", { name: "Scrollable original document pages" });
  await pdfFrame.focus();
  await page.keyboard.press("Home");
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("1");
  await page.keyboard.press("End");
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("2");
  await page.getByRole("button", { name: "Enter PDF fullscreen" }).click();
  await expect(page.getByRole("button", { name: "Exit PDF fullscreen" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Exit PDF fullscreen" }).click();
  await expect(page.getByRole("button", { name: "Enter PDF fullscreen" })).toBeVisible();
  await page.getByRole("button", { name: "Zoom in original PDF" }).click();
  await expect(page.getByRole("combobox", { name: "PDF sizing" })).toHaveValue("custom");
  await expect(page.getByLabel("PDF zoom percentage")).toBeVisible();
  await page.getByLabel("PDF layout").selectOption("single");
  await expect(page.locator(".library-pdf-page[data-pdf-page]")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
    .filter(key => key.startsWith("lycium-library-pdf-view:v1:"))
    .some(key => JSON.parse(localStorage.getItem(key) ?? "{}").singlePage === true))).toBe(true);
  await page.getByRole("button", { name: "Previous PDF page" }).click();
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("1");
  await page.getByLabel("PDF layout").selectOption("spread");
  await expect(page.locator(".library-pdf-page-list")).toHaveClass(/is-spread/);
  await page.getByLabel("PDF layout").selectOption("continuous");
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.locator(".library-source-page-link").first().click();
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("2");
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.getByRole("textbox", { name: "Search this book" }).fill("iodine mass number");
  await page.locator(".library-search-pdf-link").first().click();
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("2");
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "Continue reading General Chemistry", exact: true }).click();
  await expect(page.getByRole("spinbutton", { name: "PDF page number" })).toHaveValue("2");
  await expect(page.getByRole("combobox", { name: "PDF sizing" })).toHaveValue("custom");
  await expect(page.getByLabel("PDF zoom percentage")).toBeVisible();
});

test("embedded structured reading flows through only its assigned section range", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the structured excerpt workflow once in Chromium.");
  test.setTimeout(60_000);
  // A static same-origin host avoids React hydration replacing the test iframe.
  await page.route("**/Lycium/reader-test-host", route => route.fulfill({
    contentType: "text/html", body: "<!doctype html><html><body></body></html>",
  }));
  await page.goto("/Lycium/reader-test-host");
  await page.evaluate(() => new Promise<void>(resolve => {
    const frame = document.createElement("iframe");
    frame.id = "reader-host";
    frame.title = "Test reader host";
    frame.style.cssText = "display:block;width:100%;height:560px;border:0";
    const onMessage = (event: MessageEvent) => {
      if (event.source === frame.contentWindow && event.origin === window.location.origin &&
          event.data?.type === "ready" && event.data?.applicationId === "library-reader") {
        window.removeEventListener("message", onMessage);
        resolve();
      }
    };
    window.addEventListener("message", onMessage);
    frame.src = "/Lycium/embed/library-reader?build=development";
    document.body.append(frame);
  }));
  await expect(page.locator("#reader-host")).toBeVisible();
  await expect(page.frameLocator("#reader-host").locator(".lycium-embed-page")).toBeVisible();
  const reference = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === publication.editionIds[0]);
    type Node = { id: string; title: string; children?: Node[] };
    const flatten = (nodes: Node[]): Node[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
    const sections = flatten(edition.content);
    return {
      publicationId: publication.id,
      editionId: edition.id,
      startSection: sections.find(node => node.title.startsWith("3.4 "))?.id,
      endSection: sections.find(node => node.title.startsWith("3.5 "))?.id,
    };
  });
  expect(reference.startSection).toBeTruthy();
  expect(reference.endSection).toBeTruthy();
  await page.evaluate(config => {
    const frame = document.querySelector<HTMLIFrameElement>("#reader-host")!;
    frame.contentWindow!.postMessage({ protocol: 1, type: "initialize", applicationId: "library-reader", config: { applicationLayout: "responsive", libraryReference: { ...config, mode: "excerpt" } }, permissions: { allowInteraction: true, allowAssistance: false }, theme: "light" }, window.location.origin);
  }, reference);
  const reader = page.frameLocator("#reader-host").locator(".library-reader");
  await expect(reader).toBeVisible();
  await expect(reader.locator(".library-assigned-section")).toHaveCount(2);
  await expect(reader.locator(".library-toc-item")).toHaveCount(2);
  await expect(reader.getByRole("heading", { name: /^3\.4 / })).toBeVisible();
  await expect(reader.getByRole("heading", { name: /^3\.5 / })).toBeAttached();
  await expect.poll(() => reader.locator(".library-toc-item.is-active").textContent()).toMatch(/^3\.4 /);
  const readingPane = reader.locator(".library-assigned-excerpt");
  await expect.poll(() => readingPane.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  for (const section of await reader.locator(".library-assigned-section").all()) {
    await expect(section.locator(".library-content-block").first()).toBeAttached();
  }
  await readingPane.evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await expect.poll(() => reader.locator(".library-toc-item.is-active").textContent()).toMatch(/^3\.5 /);
  await expect(reader.locator(".library-assigned-section")).toHaveCount(2);
});

test("Library reads and searches the Lycium-hosted textbook without its publisher", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the Library desktop workflow once.");
  test.setTimeout(60_000);
  let publisherRequests = 0;
  const libraryRequests: string[] = [];
  await page.route("https://louis.pressbooks.pub/**", route => { publisherRequests++; return route.abort(); });
  await page.route("https://openbooks.macewan.ca/**", route => { publisherRequests++; return route.abort(); });
  page.on("request", request => { if (new URL(request.url()).pathname.includes("/library-data/")) libraryRequests.push(new URL(request.url()).pathname); });
  await page.goto("/Lycium/");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL(/\/Lycium\/library\/?$/);
  await page.getByRole("complementary", { name: "Library navigation" }).getByRole("link", { name: "All publications" }).click();
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Read in Lycium: General Chemistry/ })).toBeVisible();

  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("iodine mass number");
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible();
  await expect(page.getByText(/number of neutrons is 74/).first()).toBeVisible();
  await page.getByRole("button", { name: /2\.3 Atomic Structure and Symbolism/ }).first().click();
  await expect(page.getByRole("heading", { name: "2.3 Atomic Structure and Symbolism" })).toBeVisible();
  const atomicSectionId = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === publication?.editionIds?.[0]);
    type Node = { id: string; title: string; children?: Node[] };
    const flatten = (nodes: Node[]): Node[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
    return flatten(edition?.content ?? []).find(node => node.title.startsWith("2.3 "))?.id as string | undefined;
  });
  expect(atomicSectionId).toBeTruthy();
  await expect(page.locator(".library-reading-pane").getByText(/number of neutrons is 74/)).toBeVisible();
  await expect(page.getByRole("link", { name: /View original PDF stored by Lycium/ })).toHaveCount(0);
  await expect(page.locator(".library-reading-pane").getByText(/Figure 2\.13/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Original source record" })).toHaveAttribute("href", "https://louis.pressbooks.pub/chemistry1/");
  await page.getByRole("button", { name: "Bookmark this location" }).click();
  await expect(page.getByRole("button", { name: "Remove bookmark" })).toHaveAttribute("aria-pressed", "true");
  await page.goto(`/Lycium/library/?book=louis-general-chemistry-science-majors&section=${encodeURIComponent(atomicSectionId!)}`);
  await expect(page.getByRole("heading", { name: "2.3 Atomic Structure and Symbolism" })).toBeVisible();
  await page.getByRole("textbox", { name: "Search this book" }).fill("distilled white vinegar");
  await page.getByRole("button", { name: /6\.3 Molarity/ }).first().click();
  await expect(page.getByRole("heading", { name: /6\.3 Molarity/ })).toBeVisible();
  await expect(page.locator(".library-reading-pane figure").filter({ hasText: /Figure 6\./ }).first()).toBeVisible();
  await expect(page.getByText("Figure image is not included in this text edition.").first()).toBeVisible();
  const figureNodeId = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === publication?.editionIds?.[0]);
    return edition?.assets?.[0]?.contentNodeId as string | undefined;
  });
  expect(figureNodeId).toBeTruthy();
  await page.goto(`/Lycium/library/?book=louis-general-chemistry-science-majors&section=${encodeURIComponent(figureNodeId!)}`);
  const hostedFigure = page.locator(".library-reading-pane figure img").first();
  await hostedFigure.scrollIntoViewIfNeeded();
  await expect(hostedFigure).toBeVisible();
  await expect(hostedFigure).toHaveAttribute("src", /\/library-data\/editions\/louis-general-chemistry-2022-[a-f0-9]{64}-r4\/assets\//);
  expect(publisherRequests).toBe(0);
  expect(libraryRequests.some(path => path.endsWith("/library-data/manifest.json"))).toBe(true);
  expect(libraryRequests.some(path => path.endsWith("/search-index.json"))).toBe(true);
  expect(libraryRequests.some(path => /\/sections\/louis-[a-f0-9]{64}-r4-section-2-3\.json$/.test(path))).toBe(true);
  expect(libraryRequests.some(path => /\/assets\/louis-[a-f0-9]{64}-r4-figure-/.test(path))).toBe(true);

  await page.evaluate(() => localStorage.clear());
  await page.goto("/Lycium/library/?view=catalog");
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("Creative Commons Attribution");
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible();
  await page.getByRole("button", { name: /Copyright.*MacEwan Open Textbook Authoring Guide Copyright/ }).first().click();
  await expect(page.locator(".library-reading-pane").getByText(/MacEwan Open Textbook Authoring Guide Copyright/)).toBeVisible();
  await expect(page.locator(".library-reading-pane").getByText(/MacEwan University Library is licensed under a Creative Commons Attribution 4.0/)).toBeVisible();
  expect(publisherRequests).toBe(0);
  expect(libraryRequests.some(path => path.includes("/editions/macewan-open-textbook-authoring-guide-") && path.endsWith("/search-index.json"))).toBe(true);
  expect(libraryRequests.some(path => path.includes("/editions/macewan-open-textbook-authoring-guide-b4a138c890b1965e92738fb136301cedffb974deb515e6d2cabe234b3227e9bb-r2/sections/") && path.endsWith(".json"))).toBe(true);
});

test("Library shows locally saved reading progress and resumes the saved section", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark"); });
  await page.goto("/Lycium/library/?view=catalog");
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();
  const saved = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === publication?.editionIds?.[0]);
    type Node = { id: string; title: string; contentPath?: string; blocks?: unknown[]; children?: Node[] };
    const flatten = (nodes: Node[]): Node[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
    const sections = flatten(edition.content as Node[]).filter(node => Boolean(node.contentPath || node.blocks?.length));
    const section = sections[Math.floor(sections.length / 2)]!;
    const updatedAt = "2026-12-07T18:00:00.000Z";
    localStorage.setItem(`lycium-library-position:v1:${publication.id}:${edition.id}`, JSON.stringify({ sectionId: section.id, pageNumber: 1, readingMode: "normalized", fontScale: 1, updatedAt }));
    return { publicationId: publication.id, editionId: edition.id, title: publication.title, sectionId: section.id, sectionTitle: section.title, progress: Math.round((sections.indexOf(section) + 1) / sections.length * 100) };
  });
  await page.reload();
  const shelf = page.getByRole("region", { name: "Continue reading" });
  await expect(shelf.getByRole("button", { name: `Continue reading ${saved.title}` })).toBeVisible();
  await expect(shelf.getByRole("progressbar", { name: `${saved.title} reading progress` })).toHaveAttribute("aria-valuenow", String(saved.progress));
  await expect(shelf.getByText(/Last read/)).toBeVisible();
  await expect.poll(() => shelf.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/library-reading-progress-${page.viewportSize()?.width ?? "desktop"}.png`, fullPage: true });
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("region", { name: "Continue reading" }).getByRole("button", { name: `Continue reading ${saved.title}` })).toBeVisible();
  await page.screenshot({ path: `test-results/library-reading-progress-light-${page.viewportSize()?.width ?? "desktop"}.png`, fullPage: true });
  await shelf.getByRole("button", { name: `Continue reading ${saved.title}` }).click();
  await expect(page.getByRole("heading", { name: saved.sectionTitle, exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`[?&]book=${saved.publicationId}[&].*[?&]section=${saved.sectionId}|[?&]section=${saved.sectionId}`));
});

test("historical section URLs resolve to and retain their original edition", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the historical edition deep-link check once.");
  await page.goto("/Lycium/library/?view=catalog");
  const historic = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const publication = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const editionId = publication.editionIds[1] as string;
    const edition = manifest.editions.find((item: { id: string }) => item.id === editionId);
    type Node = { id: string; title: string; children?: Node[] };
    const flatten = (nodes: Node[]): Node[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
    const section = flatten(edition.content).find(node => node.title.startsWith("2.3 "));
    return { editionId, sectionId: section?.id as string };
  });
  await page.goto(`/Lycium/library/?book=louis-general-chemistry-science-majors&section=${encodeURIComponent(historic.sectionId)}`);
  await expect(page.getByRole("heading", { name: "2.3 Atomic Structure and Symbolism" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`[?&]edition=${historic.editionId}`));
  await expect(page.locator(".library-reading-pane")).toBeVisible();
});

test("Library catalog keeps portrait covers and readable cards on mobile", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chrome", "Mobile catalog layout is verified in the mobile Chromium project.");
  await page.goto("/Lycium/library/?view=catalog");
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();
  const cards = page.locator(".library-book-card");
  await expect(cards.first()).toBeVisible();
  const layout = await page.evaluate(() => {
    const grid = document.querySelector<HTMLElement>(".library-book-grid")!;
    const cover = grid.querySelector<HTMLElement>(".library-book-cover")!;
    const bounds = cover.getBoundingClientRect();
    return {
      viewport: document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth,
      columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
      coverRatio: bounds.width / bounds.height,
    };
  });
  expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.columns).toBe(2);
  expect(layout.coverRatio).toBeCloseTo(2 / 3, 1);
  const firstCard = cards.first();
  await expect(firstCard.locator(".library-book-info > *")).toHaveCount(2);
  const cover = firstCard.locator(".library-book-cover");
  await expect(cover).toBeVisible();
  await expect.poll(() => cover.evaluate(node => {
    const image = node.querySelector("img");
    return image ? image.complete && image.naturalWidth > 0 : Boolean(node.querySelector(".library-cover-title")) && getComputedStyle(node, "::before").width === "10px";
  })).toBe(true);
  await expect(firstCard.locator(".library-book-info strong")).toHaveText("General Chemistry");
  await firstCard.getByRole("button", { name: /Read in Lycium: General Chemistry/ }).click();
  await expect(page.getByRole("button", { name: "Library", exact: true })).toBeVisible();
});
