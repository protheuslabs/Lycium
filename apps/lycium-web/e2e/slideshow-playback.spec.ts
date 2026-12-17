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

test("live presentation keeps authored native tools operable", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.locator(".slideshow-insert-menu summary").filter({ hasText: "Instrument" }).click();
  await page.locator(".slideshow-insert-menu").getByRole("button", { name: "Atom Studio", exact: true }).click();
  await page.getByRole("button", { name: "Present from beginning" }).click();

  const atom = page.frameLocator('iframe[title="Embedded Atom Studio"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await expect(atom.getByRole("button", { name: "Add proton" })).toBeEnabled();
  await atom.getByRole("button", { name: "Add proton" }).click();
  await expect(atom.getByRole("complementary").getByText("Nitrogen", { exact: true })).toBeVisible();
});

test("Slideshow editor creates read-only Reaction play cues from sentence scripts", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.locator(".slideshow-insert-menu summary").filter({ hasText: "Instrument" }).click();
  await page.locator(".slideshow-insert-menu").getByRole("button", { name: "Reaction Studio", exact: true }).click();
  await page.evaluate(() => {
    const api = (window as Window & { lyciumSlideshow?: { getDocument(): { slides: { id: string }[] }; execute(command: unknown): unknown } }).lyciumSlideshow!;
    api.execute({ operation: "setSpeakerNotes", slideId: api.getDocument().slides[0]!.id, notes: "Explain conservation. Then show the balanced transformation." });
  });
  await page.getByRole("button", { name: "Show speaker notes" }).click();
  await page.getByRole("button", { name: "Enable sentence cues" }).click();
  await expect(page.getByRole("button", { name: "Add Reaction Studio play cue to sentence 1 (locks scene read-only)" })).toBeVisible();
  await page.getByRole("button", { name: "Add Reaction Studio play cue to sentence 1 (locks scene read-only)" }).click();
  const result = await page.evaluate(() => {
    type Slide = { objects: Array<{ applicationId?: string; interactionMode?: string; permissions?: { allowInteraction: boolean } }>; lecture?: { cues: Array<{ operation?: { type: string } }> } };
    const api = (window as Window & { lyciumSlideshow?: { getDocument(): { slides: Slide[] } } }).lyciumSlideshow!;
    const slide = api.getDocument().slides[0]!;
    return { cue: slide.lecture?.cues[0]?.operation?.type, app: slide.objects.find(object => object.applicationId === "reaction-studio") };
  });
  expect(result.cue).toBe("play-reaction");
  expect(result.app).toMatchObject({ interactionMode: "readonly", permissions: { allowInteraction: false } });
});

test("Slideshow authoring keeps spoken wording and captions separate from the canonical script", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.evaluate(() => {
    const api = (window as Window & { lyciumSlideshow?: { getDocument(): { slides: { id: string }[] }; execute(command: unknown): unknown } }).lyciumSlideshow!;
    api.execute({ operation: "setSpeakerNotes", slideId: api.getDocument().slides[0]!.id, notes: "The molecule is H₂O." });
  });
  await page.getByRole("button", { name: "Show speaker notes" }).click();
  await page.getByRole("button", { name: "Enable sentence cues" }).click();
  await page.getByLabel("Spoken wording (optional)").fill("The molecule is water.");
  await page.getByLabel("Caption wording (optional)").fill("H₂O, a water molecule.");
  const sentence = await page.evaluate(() => {
    type Sentence = { text: string; spokenText?: string; captionText?: string };
    type Api = { getDocument(): { slides: { notes: string; lecture?: { sentences: Sentence[] } }[] } };
    const api = (window as Window & { lyciumSlideshow?: Api }).lyciumSlideshow!;
    return { notes: api.getDocument().slides[0]!.notes, sentence: api.getDocument().slides[0]!.lecture!.sentences[0] };
  });
  expect(sentence).toEqual({ notes: "The molecule is H₂O.", sentence: { id: expect.any(String), text: "The molecule is H₂O.", spokenText: "The molecule is water.", captionText: "H₂O, a water molecule." } });
});
