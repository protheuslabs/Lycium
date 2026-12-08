import { expect, test } from "@playwright/test";

test("Text-to-Speech Reader uses device speech controls and preserves text settings", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark");
    const scope = window as Window & { __lyciumSpeechText?: string[] };
    scope.__lyciumSpeechText = [];
    const speech = window.speechSynthesis;
    speech.speak = utterance => scope.__lyciumSpeechText?.push(utterance.text);
    speech.pause = () => {};
    speech.resume = () => {};
    speech.cancel = () => {};
  });
  await page.goto("/Lycium/utilities/text-to-speech-reader");
  const reader = page.locator(".text-to-speech-reader");
  await expect(page.getByRole("heading", { name: "Text-to-Speech Reader" })).toBeVisible();
  await reader.getByLabel("Text to read").fill("Listen to this short passage about atoms and molecules.");
  const speed = reader.getByRole("slider", { name: "Reading speed" });
  await speed.focus();
  await speed.press("Home");
  for (let step = 0; step < 8; step += 1) await speed.press("ArrowRight");
  await expect(reader.getByText("9 words · about 1 min")).toBeVisible();
  await reader.getByRole("button", { name: "Start reading" }).click();
  await expect(reader.getByRole("status")).toHaveText("Reading aloud");
  await expect.poll(() => page.evaluate(() => (window as Window & { __lyciumSpeechText?: string[] }).__lyciumSpeechText?.at(-1))).toBe("Listen to this short passage about atoms and molecules.");
  await reader.getByRole("button", { name: "Pause" }).click();
  await expect(reader.getByRole("status")).toHaveText("Reading paused");
  await reader.getByRole("button", { name: "Resume" }).click();
  await expect(reader.getByRole("status")).toHaveText("Reading aloud");
  await reader.getByRole("button", { name: "Stop" }).click();
  await expect(reader.getByRole("status")).toHaveText("Ready");
  await page.reload();
  await expect(page.locator(".text-to-speech-reader").getByLabel("Text to read")).toHaveValue("Listen to this short passage about atoms and molecules.");
  await expect(page.locator(".text-to-speech-reader").getByLabel("Reading speed")).toHaveValue("1.4");
  await expect.poll(() => page.locator(".text-to-speech-reader").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/text-to-speech-reader-dark-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quickTools = page.getByRole("dialog", { name: "Quick Tools" });
  await quickTools.getByRole("textbox", { name: "Search utilities" }).fill("Text-to-Speech Reader");
  await quickTools.getByRole("button", { name: "Open Text-to-Speech Reader" }).click();
  await expect(page.getByRole("dialog", { name: "Text-to-Speech Reader" }).locator(".text-to-speech-reader")).toBeVisible();

  await page.goto("/Lycium/utilities/text-to-speech-reader");
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".text-to-speech-reader")).toBeVisible();
  await expect.poll(() => page.locator(".text-to-speech-reader").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/text-to-speech-reader-light-${page.viewportSize()?.width}.png`, fullPage: true });
});
