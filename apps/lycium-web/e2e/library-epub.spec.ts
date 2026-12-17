import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

test("EPUB navigation and reading position survive reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run EPUB integration once.");
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [], addEventListener: () => {}, removeEventListener: () => {},
      speak: (utterance: { text: string }) => spoken.push(utterance.text), pause: () => {}, resume: () => {}, cancel: () => {},
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
  });
  const fixture = await readFile(fileURLToPath(new URL("../../../scripts/library/fixtures/library-reader-fixture.epub", import.meta.url)));
  await page.route("**/library-data/manifest.json", async route => {
    const manifest = await (await route.fetch()).json();
    const book = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === book.editionIds[0]);
    edition.externalSource = { url: "https://example.test/fixture.epub", format: "epub" };
    await route.fulfill({ json: manifest });
  });
  await page.route("https://example.test/fixture.epub", route => route.fulfill({ contentType: "application/epub+zip", body: fixture, headers: { "access-control-allow-origin": "*" } }));
  await page.goto("/Lycium/library");
  await page.getByRole("button", { name: /Open details for General Chemistry/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Read in Lycium" }).click();
  const reader = page.getByRole("region", { name: "EPUB reader" });
  await expect(reader).toBeVisible();
  const chapter = reader.frameLocator("iframe");
  await expect(chapter.getByText("First original fixture paragraph.")).toBeVisible();
  await reader.getByLabel("Page theme").selectOption("dark");
  await expect(chapter.locator("body")).toHaveCSS("background-color", "rgb(32, 36, 42)");
  await reader.getByLabel("Page theme").selectOption("light");
  await expect(chapter.locator("body")).toHaveCSS("background-color", "rgb(255, 253, 247)");
  await reader.getByLabel("Page theme").selectOption("original");
  await reader.getByLabel("Text size").selectOption("140");
  await page.getByRole("button", { name: "Read aloud" }).click();
  await page.getByRole("button", { name: "Play audio" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(" "))).toContain("First chapter");
  await expect.poll(() => chapter.getByText("First original fixture paragraph.").evaluate(element => element.ownerDocument.defaultView?.CSS.highlights.has("library-narration"))).toBe(true);
  await page.getByRole("button", { name: "Stop audio" }).click();
  await reader.getByLabel("Search EPUB").fill("Second original");
  await reader.getByRole("button", { name: "Search", exact: true }).click();
  await expect(reader.getByRole("alert")).toHaveCount(0);
  await expect(reader.getByRole("status")).toContainText("matches");
  await reader.getByRole("button", { name: /Chapter 2:.*Second original/ }).click();
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const key = Object.keys(localStorage).find(item => item.startsWith("lycium-library-epub-position:v1:"));
    return key ? localStorage.getItem(key) : "";
  })).toMatch(/epubcfi\(\/6\/4/);
  await page.getByRole("button", { name: "Bookmark this location" }).click();
  await expect(page.getByRole("button", { name: "Remove bookmark" })).toBeVisible();
  const savedLink = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(item => item.startsWith("lycium-library-epub-position:v1:"))!;
    const url = new URL(location.href);
    url.searchParams.set("book", "louis-general-chemistry-science-majors");
    url.searchParams.set("cfi", localStorage.getItem(key)!);
    return url.toString();
  });
  await reader.getByLabel("EPUB chapter").selectOption({ label: "First chapter" });
  await page.getByRole("button", { name: "Manage bookmarks" }).click();
  await page.getByRole("region", { name: "Bookmarks" }).getByRole("button", { name: /General Chemistry|EPUB location/ }).first().click();
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
  await page.goto(savedLink);
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
  await chapter.getByText("Second original fixture paragraph.").evaluate(element => {
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(element);
    const selection = element.ownerDocument.getSelection()!;
    selection.removeAllRanges(); selection.addRange(range);
    element.ownerDocument.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  });
  await reader.getByRole("button", { name: "Save highlight" }).click();
  await expect.poll(() => page.evaluate(() => Object.entries(localStorage).some(([key, value]) => key.startsWith("lycium-library-annotations:") && value.includes("epubCfi")))).toBe(true);
  await reader.getByLabel("EPUB chapter").selectOption({ label: "Second chapter" });
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith("lycium-library-epub-position:v1:")))).toBe(true);
  await page.reload();
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
  await expect(reader.getByLabel("Text size")).toHaveValue("140");
  await reader.getByLabel("EPUB chapter").selectOption({ label: "First chapter" });
  await expect(chapter.getByText("First original fixture paragraph.")).toBeVisible();
  await page.getByRole("tab", { name: /Highlights/ }).click();
  await page.getByRole("button", { name: /Second original fixture paragraph/ }).click();
  await expect(chapter.getByText("Second original fixture paragraph.")).toBeVisible();
});
