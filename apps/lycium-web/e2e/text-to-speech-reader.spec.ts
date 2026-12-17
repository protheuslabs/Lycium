import { expect, test } from "@playwright/test";

test("Speech Studio preserves scripts and settings without downloading a model", async ({ page }) => {
  await page.goto("/Lycium/utilities/text-to-speech-reader");
  await expect(page.getByRole("heading", { name: "Speech Studio", level: 1 })).toBeVisible();
  const workspace = page.getByRole("region", { name: "Neural text-to-speech studio" });
  const script = workspace.getByLabel("Text to turn into speech");
  await script.fill("Listen to this short passage about atoms and molecules.");
  await expect(workspace.locator("#tts-text-count")).toContainText("9 words");
  const settings = page.getByRole("complementary", { name: "Speech settings" });
  await expect(settings.getByLabel("Speech model")).toBeVisible();
  await settings.getByRole("checkbox", { name: /Save this draft on this device/ }).check();
  const voice = settings.getByLabel("Neural voice");
  const initialVoice = await voice.inputValue();
  await settings.getByRole("button", { name: "Collapse voice settings sidebar" }).click();
  await page.getByRole("button", { name: "Voice & settings" }).click();
  await expect(voice).toHaveValue(initialVoice);
  await page.reload();
  await expect(script).toHaveValue("Listen to this short passage about atoms and molecules.");
  await expect.poll(() => page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
