import { expect,test,type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const path = "/Lycium/tools/flashcards";
async function sample(page: Page) {
  test.info().setTimeout(60_000);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".fc-loading")).toHaveCount(0, { timeout: 60_000 });
  const sampleButton = page.getByRole("button", { name: "Try a chemistry sample" });
  await expect(sampleButton).toBeVisible({ timeout: 60_000 });
  await sampleButton.click();
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toBeVisible();
}
async function reveal(page: Page) { await page.getByRole("button", { name: "Reveal answer", exact: true }).click(); }

test("completes, restarts, and reviews only this round's missed cards", async ({ page }) => {
  await sample(page);
  await reveal(page); await page.getByRole("button", { name: /^Still learning/ }).click();
  await reveal(page); await page.getByRole("button", { name: "Know it", exact: false }).click();
  await reveal(page); await page.getByRole("button", { name: "Know it", exact: false }).click();
  await expect(page.getByRole("heading", { name: "Round complete" })).toBeFocused();
  await expect(page.locator(".fc-results")).toContainText("67%");
  await expect(page.locator(".fc-results > div").nth(0)).toContainText("3");
  await page.getByRole("button", { name: "Review 1 missed" }).click();
  await expect(page.locator(".fc-round-progress")).toContainText("/ 1");
  await reveal(page); await page.getByRole("button", { name: "Know it", exact: false }).click();
  await expect(page.locator(".fc-results")).toContainText("100%");
  await page.getByRole("button", { name: "Start again", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toBeVisible();
  await expect(page.locator(".fc-round-progress")).toContainText(/^0 \/ \d+ graded/);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".fc-loading")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator(".fc-round-progress")).toContainText(/^0 \/ \d+ graded/, { timeout: 60_000 });
  await expect(page.getByLabel("Study cards")).toContainText("Needs review (0)");
});

test("typed-answer Learn mode checks answers then repeats only the missed card", async ({ page }) => {
  await sample(page);
  await page.getByRole("button", { name: "Switch to typed-answer Learn mode" }).click();
  await expect(page.getByRole("button", { name: "Switch to flip-card mode" })).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("Type your answer").fill("The number of protons in its nucleus");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.locator(".fc-typed-feedback")).toContainText("matches");
  await page.getByRole("button", { name: "Know it — mark known" }).click();

  await page.getByLabel("Type your answer").fill("not sure");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.locator(".fc-typed-feedback")).toContainText("Compare your response");
  await expect(page.locator(".fc-typed-response")).toHaveText("Your answer: not sure");
  await page.getByRole("button", { name: "Still learning — move to review" }).click();

  await page.getByLabel("Type your answer").fill("H2O");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.locator(".fc-typed-feedback")).toContainText("matches");
  await page.getByRole("button", { name: "Know it — mark known" }).click();
  await expect(page.locator(".fc-round-progress")).toContainText("/ 1 graded");
  await expect(page.getByRole("button", { name: "Answer hidden until you check a typed response" })).toHaveAccessibleDescription("What does pH measure?");

  await page.getByLabel("Type your answer").fill("The acidity or basicity of an aqueous solution");
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Know it — mark known" }).click();
  await expect(page.getByRole("heading", { name: "Targeted practice complete" })).toBeVisible();
});

test("typed practice can reveal a forgotten answer without inventing a response", async ({ page }) => {
  await sample(page);
  await page.getByRole("button", { name: "Switch to typed-answer Learn mode" }).click();
  await expect(page.getByRole("button", { name: "Check answer" })).toBeDisabled();
  await page.getByRole("button", { name: "I don’t know" }).click();
  await expect(page.locator(".fc-typed-feedback")).toContainText("No answer submitted");
  await expect(page.getByRole("button", { name: "Flip card to prompt" })).toHaveAccessibleDescription("The number of protons in its nucleus.");
  await page.getByRole("button", { name: "Still learning — move to review" }).click();
  await expect(page.getByLabel("Type your answer")).toBeEmpty();
  await expect(page.locator(".fc-round-progress")).toContainText("1 / 3 graded");
});

test("deck list and grid expose counts, due indicators, and direct study actions", async ({ page }) => {
  await sample(page);
  const mobile = (page.viewportSize()?.width ?? 1280) < 800;
  if (mobile) {
    const header = page.locator(".flashcards-header");
    const back = await header.locator(".tool-workspace-back").boundingBox();
    const title = await header.locator("h1").boundingBox();
    const actions = await header.locator(".tool-workspace-header-actions").boundingBox();
    expect(back && title && actions).toBeTruthy();
    expect(title!.y).toBeGreaterThanOrEqual(back!.y + back!.height - 1);
    expect(title!.y).toBeGreaterThanOrEqual(actions!.y + actions!.height - 1);
  }
  if (mobile) await page.getByLabel("Choose deck", { exact: true }).click();
  else await page.getByRole("button", { name: /^My decks/ }).click();
  await page.getByRole("button", { name: "Grid view" }).click();
  const deckList = page.locator(mobile ? ".fc-mobile-deck-picker .fc-deck-list" : ".flashcards-sidebar .fc-deck-list");
  const deckItems = page.locator(mobile ? ".fc-mobile-deck-picker .fc-deck-item" : ".flashcards-sidebar .fc-deck-item");
  await expect(deckList).toHaveClass(/is-grid/);
  await expect(deckItems.first()).toContainText("3 cards");
  await expect(deckItems.first()).toContainText("0 due");
  if (mobile) await page.getByRole("button", { name: /Chemistry fundamentals/ }).click();
  else await page.getByRole("button", { name: "Study Chemistry fundamentals" }).click();
  await expect(page.locator(".fc-round-progress")).toContainText("/ 3 graded");
  if (mobile) await page.getByLabel("Choose deck", { exact: true }).click();
  else await page.getByRole("button", { name: /^My decks/ }).click();
  await page.getByRole("button", { name: "List view" }).click();
  await expect(deckList).not.toHaveClass(/is-grid/);
});

test("on-device Kokoro pronunciation is opt-in and remembers its setting without loading audio", async ({ page }) => {
  await sample(page);
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByLabel("Use on-device Kokoro voice").check();
  await expect(page.getByLabel("Kokoro voice", { exact: true })).toContainText("Bella");
  await expect(page.locator(".fc-settings")).toContainText("model downloads only on first use");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium-flashcard-speech-v1") ?? "null"))).toMatchObject({ neural: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByLabel("Study settings", { exact: true }).click();
  await expect(page.getByLabel("Use on-device Kokoro voice")).toBeChecked();
  await expect(page.getByRole("button", { name: "Read current side aloud" })).toBeEnabled();
});

test("study mode offers one clear reveal action and keeps management in the editor", async ({ page }, testInfo) => {
  await sample(page);
  await expect(page.getByLabel("Deck title", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Deck color", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Needs review", exact: false })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Know it", exact: false })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toBeVisible();
  const before = await page.locator(".fc-grade-actions").boundingBox();
  if (testInfo.project.name === "mobile-chrome") {
    await expect(page.locator(".fc-card-stage")).toBeInViewport({ ratio: 0.4 });
    await expect(page.locator(".fc-shortcut-help")).not.toBeVisible();
    await expect(page.getByLabel("Choose deck", { exact: true })).toBeVisible();
    await expect(page.locator(".fc-card-hint .fc-touch-hint").first()).toBeVisible();
  }
  await reveal(page);
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Know it", exact: false })).toBeVisible();
  expect((await page.locator(".fc-grade-actions").boundingBox())?.height).toBe(before?.height);
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("flashcards-answer.png"), fullPage: true });
});

test("inline editing preserves a pending new card and restores row focus", async ({ page }, testInfo) => {
  await sample(page);
  await page.getByRole("button", { name: "Edit deck" }).click();
  const add = page.getByRole("form", { name: "Add a card", exact: true });
  await add.getByRole("textbox", { name: "Front Question or term" }).fill("Pending question");
  await page.getByRole("button", { name: "Edit card 1", exact: true }).click();
  let inline = page.getByRole("form", { name: "Edit card 1", exact: true });
  await expect(inline.getByRole("textbox", { name: "Front Question or term" })).toBeFocused();
  await inline.getByRole("textbox", { name: "Back Answer or explanation" }).fill("Updated answer");
  await inline.getByRole("textbox", { name: "Back Answer or explanation" }).press("ControlOrMeta+Enter");
  await expect(page.getByRole("button", { name: "Edit card 1", exact: true })).toBeFocused();
  await expect(add.getByRole("textbox", { name: "Front Question or term" })).toHaveValue("Pending question");
  await page.getByRole("button", { name: "Edit card 1", exact: true }).click();
  inline = page.getByRole("form", { name: "Edit card 1", exact: true });
  await inline.getByRole("textbox", { name: "Front Question or term" }).fill("Discard this edit");
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("flashcards-inline-editor.png"), fullPage: true });
  await inline.getByRole("textbox", { name: "Front Question or term" }).press("Escape");
  await expect(page.getByRole("button", { name: "Edit card 1", exact: true })).toBeFocused();
  await expect(page.locator(".fc-card-row").first()).not.toContainText("Discard this edit");
  await add.getByRole("textbox", { name: "Back Answer or explanation" }).fill("Pending answer");
  await add.getByRole("textbox", { name: "Back Answer or explanation" }).press("ControlOrMeta+Enter");
  await expect(add.getByRole("textbox", { name: "Front Question or term" })).toBeEmpty();
  await expect(add.getByRole("textbox", { name: "Front Question or term" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "4 cards in this deck" })).toBeVisible();
});

test("vocabulary composer gives term and definition prompts and saves compatible cards", async ({ page }) => {
  await sample(page);
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByRole("button", { name: "Terms & definitions" }).click();
  const add = page.getByRole("form", { name: "Add a card", exact: true });
  await add.getByRole("textbox", { name: "Term Word or phrase" }).fill("aberration");
  await add.getByRole("textbox", { name: "Definition Meaning, with an example if useful" }).fill("A departure from the usual pattern. Example: an aberration in the results.");
  await add.getByRole("button", { name: "Add card" }).click();
  await expect(page.locator(".fc-card-row").last()).toContainText("aberration");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-flashcards-v1") ?? "{}"));
  const card = saved.decks[0].cards.at(-1);
  expect(card).toMatchObject({ front: "aberration", back: "A departure from the usual pattern. Example: an aberration in the results." });
});

test("flips both ways, scopes keyboard shortcuts, and prevents hidden-answer grading", async ({ page }) => {
  await sample(page);
  const trigger = page.locator("[data-study-card]");
  await trigger.focus(); await page.keyboard.press("2");
  await expect(page.locator(".fc-round-progress")).toContainText(/^0 \/ \d+ graded/);
  const before = await trigger.boundingBox();
  await page.keyboard.press("Space");
  await expect(page.locator(".fc-card-inner")).toHaveClass(/is-flipped/);
  await expect(page.locator(".fc-card-back")).toHaveAttribute("aria-hidden", "false");
  await page.keyboard.press("Space");
  await expect(page.locator(".fc-card-inner")).not.toHaveClass(/is-flipped/);
  expect((await trigger.boundingBox())?.height).toBe(before?.height);
  await page.keyboard.press("Enter"); await page.keyboard.press("2");
  await expect(page.locator(".fc-round-progress")).toContainText(/^1 \/ \d+ graded/);
  await page.getByRole("button", { name: "Restart session", exact: true }).focus(); await page.keyboard.press("2");
  await expect(page.locator(".fc-round-progress")).toContainText(/^1 \/ \d+ graded/);
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByRole("textbox", { name: "Front Question or term" }).fill("Typed prompt");
  await page.keyboard.press("Space");
  await expect(page.getByRole("textbox", { name: "Front Question or term" })).toHaveValue("Typed prompt ");
});

test("supports stars, reverse sides, deck colors, focus mode and reduced motion", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sample(page);
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByLabel("Deck color", { exact: true }).click();
  await page.getByRole("button", { name: "Violet deck color" }).click();
  await page.getByLabel("Deck color", { exact: true }).click();
  await expect(page.locator(".flashcards-app")).toHaveAttribute("style", /#8060b5/);
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await page.getByRole("button", { name: "Star card", exact: true }).click();
  await page.getByLabel("Study cards").selectOption("starred");
  await expect(page.locator(".fc-round-progress")).toContainText("/ 1");
  await page.getByRole("button", { name: "Unstar card", exact: true }).click();
  await expect(page.locator(".fc-round-progress")).toContainText("/ 1");
  await expect(page.getByLabel("Study cards").locator("option:checked")).toHaveText("Starred round (1)");
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByLabel("Start with back side").check();
  await page.getByLabel("Tint cards with deck color").check();
  await expect(page.locator(".fc-card-front")).toContainText("The number of protons");
  await page.getByLabel("Study settings", { exact: true }).click();
  const duration = await page.locator(".fc-card-inner").evaluate((node) => getComputedStyle(node).transitionDuration);
  expect(duration).toBe("0s");
  await page.getByRole("button", { name: "Focus mode", exact: true }).click();
  await expect(page.locator(".flashcards-sidebar")).not.toBeVisible();
  await page.getByRole("button", { name: "Exit focus mode" }).click();
  if (testInfo.project.name === "chromium") {
    const autoplay = page.getByRole("button", { name: "Start autoplay", exact: true });
    await autoplay.scrollIntoViewIfNeeded();
    await expect(autoplay).toBeInViewport({ ratio: 1 });
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("flashcards-color.png"), fullPage: true });
});

test("bulk imports 100 cards, searches, edits, cancels, reorders, duplicates, and persists", async ({ page }) => {
  test.info().setTimeout(60_000);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  const createDeck = page.getByRole("button", { name: "Create a deck", exact: true });
  await expect(createDeck).toBeVisible({ timeout: 60_000 });
  await createDeck.click();
  await page.getByLabel("Deck title", { exact: true }).fill("Lab revision");
  await page.getByRole("button", { name: "Import in bulk" }).click();
  await page.getByLabel("Term and definition pairs").fill(Array.from({ length: 100 }, (_, i) => "Term " + i + "\tDefinition " + i).join("\n"));
  await page.getByRole("button", { name: "Preview cards" }).click();
  await expect(page.getByRole("heading", { name: "100 cards ready" })).toBeVisible();
  await page.getByRole("button", { name: "Import 100 cards" }).click();
  await expect(page.getByRole("heading", { name: "100 cards in this deck" })).toBeVisible();
  await page.getByLabel("Search cards").fill("Term 98");
  await expect(page.locator(".fc-card-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Edit card 99", exact: true }).click();
  await page.getByRole("form", { name: "Edit card 99", exact: true }).getByRole("textbox", { name: "Back Answer or explanation" }).fill("Updated explanation");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Edit card 99", exact: true })).toBeFocused();
  await expect(page.locator(".fc-card-row")).toContainText("Updated explanation");
  await page.getByRole("button", { name: "Edit card 99", exact: true }).click();
  await page.getByRole("form", { name: "Edit card 99", exact: true }).getByRole("textbox", { name: "Front Question or term" }).fill("Unsaved");
  await page.getByRole("button", { name: "Cancel edit" }).click();
  await expect(page.locator(".fc-card-row")).toContainText("Term 98");
  await page.getByLabel("More actions for card 99", { exact: true }).click();
  await page.getByRole("button", { name: "Move up", exact: true }).click();
  await expect(page.getByLabel("More actions for card 98", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "101 cards in this deck" })).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Lab revision" })).toBeVisible();
  await page.getByRole("button", { name: "Edit deck" }).click();
  await expect(page.getByLabel("Deck title", { exact: true })).toHaveValue("Lab revision");
  await expect(page.getByRole("heading", { name: "101 cards in this deck" })).toBeVisible();
});

test("exports and reimports JSON and CSV without replacing existing decks", async ({ page }) => {
  await sample(page);
  await page.getByLabel("Download", { exact: true }).click();
  const jsonPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export deck JSON" }).click();
  const jsonPath = await (await jsonPromise).path();
  if (!jsonPath) throw new Error("JSON download missing");
  await page.getByLabel("Upload", { exact: true }).click();
  await page.getByRole("button", { name: "Import cards or notes" }).click();
  await page.getByLabel("Import deck file").setInputFiles({ name: "deck.json", mimeType: "application/json", buffer: await readFile(jsonPath) });
  await page.getByRole("button", { name: "Import 3 cards" }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-flashcards-v1") ?? "{}"));
  expect(saved.decks).toHaveLength(2); expect(saved.decks[0].id).not.toBe(saved.decks[1].id);
  const csvPromise = page.waitForEvent("download");
  await page.getByLabel("Download", { exact: true }).click();
  await page.getByRole("button", { name: "Export cards CSV" }).click();
  const csvPath = await (await csvPromise).path();
  if (!csvPath) throw new Error("CSV download missing");
  await page.getByLabel("Upload", { exact: true }).click();
  await page.getByRole("button", { name: "Import cards or notes" }).click();
  await page.getByLabel("Import deck file").setInputFiles({ name: "deck.csv", mimeType: "text/csv", buffer: await readFile(csvPath) });
  await expect(page.getByRole("heading", { name: "3 cards ready" })).toBeVisible();
});

test("autoplay reveals both sides, pauses, and completes without invented grades", async ({ page }) => {
  await sample(page);
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByLabel("Seconds per side").selectOption("2");
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByRole("button", { name: "Start autoplay", exact: true }).click();
  await expect(page.getByRole("button", { name: "Flip card to prompt", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause autoplay", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start autoplay", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.locator(".fc-study").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".fc-card-prompt")).toHaveText("What does pH measure?");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".fc-card-prompt")).toHaveText("What is the formula for water?");
  await page.getByRole("button", { name: "Start autoplay", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Round complete" })).toBeVisible({ timeout: 7000 });
  await expect(page.locator(".fc-complete")).toContainText("0 of 3 cards graded");
});

test("preserves invalid saved data and explains unavailable persistence", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-flashcards-v1", "original unreadable content"));
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".fc-storage-warning")).toContainText("original data has been preserved");
  await page.getByRole("button", { name: "Create a deck", exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem("lycium-flashcards-v1"))).toBe("original unreadable content");
});

test("reads either side aloud with the selected voice and speed", async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: Array<{ text: string; rate: number; voice: string | undefined }> = [];
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
      text: string;
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [{ voiceURI: "test-english", name: "Test English", lang: "en-US" }],
      addEventListener: () => {}, removeEventListener: () => {}, cancel: () => {},
      speak: (utterance: SpeechSynthesisUtterance) => spoken.push({ text: utterance.text, rate: utterance.rate, voice: utterance.voice?.voiceURI }),
    } });
    Object.defineProperty(window, "testSpoken", { value: spoken });
  });
  await sample(page);
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByLabel("Voice and language").selectOption("test-english");
  await page.getByLabel("Reading speed").selectOption("1.25");
  await page.getByLabel("Study settings", { exact: true }).click();
  await page.getByRole("button", { name: "Read current side aloud", exact: true }).click();
  await reveal(page);
  await page.getByRole("button", { name: "Read current side aloud", exact: true }).click();
  const spoken = await page.evaluate(() => (window as Window & { testSpoken: Array<{ text: string; rate: number; voice: string }> }).testSpoken);
  expect(spoken).toHaveLength(2);
  expect(spoken[0]).toMatchObject({ rate: 1.25, voice: "test-english" });
  expect(spoken[1].text).toContain("number of protons");
});

test("switching decks resets transient editing and supports dark theme", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
  await sample(page);
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByRole("button", { name: "Edit card 1", exact: true }).click();
  if (testInfo.project.name === "mobile-chrome") {
    await page.getByLabel("Choose deck", { exact: true }).click();
    await page.getByRole("button", { name: "Create a deck", exact: true }).click();
  } else {
    await page.getByRole("button", { name: /^My decks/ }).click();
    await page.getByLabel("Create deck", { exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: "Add a card", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Front Question or term" })).toBeEmpty();
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your first card starts here" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  if (testInfo.project.name === "mobile-chrome") {
    await page.getByLabel("Choose deck", { exact: true }).click();
    await page.getByRole("button", { name: /Chemistry fundamentals 3 cards/ }).click();
  } else {
    await page.getByRole("button", { name: /^My decks/ }).click();
    await page.getByRole("button", { name: "Study Chemistry fundamentals" }).click();
  }
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: testInfo.outputPath("flashcards-dark.png"), fullPage: true });
});

test("deleting cards and decks removes their review records", async ({ page }) => {
  await sample(page);
  await reveal(page); await page.getByRole("button", { name: "Know it", exact: false }).click();
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByLabel("More actions for card 1", { exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete card", exact: true }).click();
  await expect(page.getByRole("heading", { name: "2 cards in this deck" })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-flashcards-v1") ?? "{}"));
  expect(Object.keys(saved.history[saved.decks[0].id])).toHaveLength(0);
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await expect(page.locator(".fc-card-front")).toContainText("pH");
  await page.getByRole("button", { name: "Edit deck" }).click();
  await page.getByLabel("Deck actions", { exact: true }).click();
  await page.getByRole("button", { name: "Delete deck", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Learn it. Recall it. Keep it." })).toBeVisible();
});

test("touch swipes navigate without flipping or grading", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chrome", "Touch gestures are exercised on the mobile device.");
  await sample(page);
  await page.locator(".fc-card-trigger").scrollIntoViewIfNeeded();
  const rect = await page.locator(".fc-card-trigger").boundingBox();
  if (!rect) throw new Error("Study card missing");
  const client = await page.context().newCDPSession(page);
  const x = rect.x + rect.width * .75, y = rect.y + rect.height * .5;
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 100, y }] });
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".fc-study-title")).toContainText("2 / 3");
  await expect(page.locator(".fc-round-progress")).toContainText(/^0 \/ \d+ graded/);
  await expect(page.getByRole("button", { name: "Reveal answer", exact: true })).toBeVisible();
});
