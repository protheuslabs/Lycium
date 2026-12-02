import { expect, test } from "@playwright/test";

test("presentation playback supports keyboard navigation, fade transitions, and exit", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByRole("button", { name: "New slide" }).first().click();
  await page.getByRole("combobox", { name: "Slide transition" }).selectOption("fade");
  await page.evaluate(() => {
    const api = (window as Window & { lyciumSlideshow?: { getDocument(): { slides: { id: string }[] }; execute(command: unknown): unknown } }).lyciumSlideshow!;
    const slides = api.getDocument().slides;
    api.execute({ operation: "setSpeakerNotes", slideId: slides[0]!.id, notes: "First instructor note" });
    api.execute({ operation: "setSpeakerNotes", slideId: slides[1]!.id, notes: "Second instructor note" });
  });
  await page.getByRole("button", { name: "Present from beginning" }).click();

  const playback = page.getByRole("region", { name: "Presentation playback" });
  await expect(playback.getByText("1 / 2")).toBeVisible();
  await expect(playback).not.toContainText("First instructor note");
  const popupPromise = page.waitForEvent("popup");
  await playback.getByRole("button", { name: "Open presenter view" }).click();
  const presenter = await popupPromise;
  await expect(presenter.locator("#lycium-presenter-notes")).toHaveText("First instructor note");
  await page.keyboard.press("ArrowRight");
  await expect(playback.getByText("2 / 2")).toBeVisible();
  await expect(playback.locator(".slideshow-present-slide")).toHaveClass(/is-fade/);
  await expect(presenter.locator("#lycium-presenter-notes")).toHaveText("Second instructor note");
  await page.keyboard.press("ArrowLeft");
  await expect(playback.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(playback).toHaveCount(0);
  await expect.poll(() => presenter.isClosed()).toBe(true);
});
