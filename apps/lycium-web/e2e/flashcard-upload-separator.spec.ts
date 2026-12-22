import { expect, test } from "@playwright/test";

test("Flashcards imports semicolon CSV files and honors the selected header option", async ({ page }) => {
  await page.goto("/Lycium/tools/flashcards", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Import notes", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Build a deck from your notes" });
  await dialog.getByLabel("Skip first row").check();
  await dialog.getByLabel("Import deck file").setInputFiles({
    name: "synthetic-deck.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('Prompt label;Response label\r\n"Term; with punctuation";"First line\nSecond line"'),
  });
  await expect(dialog.getByLabel("Column separator")).toHaveValue(";");
  await expect(dialog.getByRole("heading", { name: "1 card ready" })).toBeVisible();
  await expect(dialog.getByRole("cell", { name: "Term; with punctuation" })).toBeVisible();
  await expect(dialog.getByRole("cell", { name: "Prompt label" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Import 1 card" }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("lycium-flashcards-v1") ?? "{}");
    return saved.decks?.[0]?.cards?.map(({ front, back }: { front: string; back: string }) => ({ front, back }));
  })).toEqual([{ front: "Term; with punctuation", back: "First line\nSecond line" }]);
});
