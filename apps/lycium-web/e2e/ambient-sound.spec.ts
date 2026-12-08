import { expect, test } from "@playwright/test";

test("ambient mixer restores independent levels and saved presets", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark");
  });

  await page.goto("/Lycium/utilities/ambient-sound-mixer");
  const mixer = page.getByRole("region", { name: "Ambient sound mixer", exact: true });
  await expect(mixer).toBeVisible();
  const rainToggle = mixer.getByRole("button", { name: "Turn on Rain" });
  await rainToggle.click();
  await expect(mixer.getByRole("button", { name: "Turn off Rain" })).toHaveAttribute("aria-pressed", "true");
  await expect(mixer.getByRole("slider", { name: "Rain volume" })).toHaveValue("35");
  await mixer.getByRole("button", { name: "Stop all sounds" }).click();
  const rain = mixer.getByRole("slider", { name: "Rain volume" });
  const brownNoise = mixer.getByRole("slider", { name: "Brown noise volume" });
  await rain.focus();
  await rain.press("End");
  await brownNoise.focus();
  await brownNoise.press("End");
  await brownNoise.press("ArrowLeft");
  await expect(rain).toHaveValue("100");
  await expect(brownNoise).toHaveValue("99");

  await mixer.getByRole("textbox", { name: "Preset name" }).fill("Rain and low noise");
  await mixer.getByRole("button", { name: "Save", exact: true }).click();
  await expect(mixer.getByRole("combobox", { name: "Saved sound presets" })).toContainText("Rain and low noise");
  await page.screenshot({ path: `test-results/ambient-mixer-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.reload();
  const restoredMixer = page.getByRole("region", { name: "Ambient sound mixer", exact: true });
  await expect(restoredMixer.getByRole("slider", { name: "Rain volume" })).toHaveValue("100");
  await expect(restoredMixer.getByRole("slider", { name: "Brown noise volume" })).toHaveValue("99");
  await restoredMixer.getByRole("combobox", { name: "Saved sound presets" }).selectOption({ label: "Rain and low noise" });
  await restoredMixer.getByRole("button", { name: "Stop all sounds" }).click();
  await expect(restoredMixer.getByRole("slider", { name: "Rain volume" })).toHaveValue("0");
  await expect(restoredMixer.getByRole("slider", { name: "Brown noise volume" })).toHaveValue("0");

  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect.poll(() => page.locator("html").getAttribute("data-theme")).toBe("light");
  await expect(page.getByRole("region", { name: "Ambient sound mixer", exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/ambient-mixer-light-${page.viewportSize()?.width}.png`, fullPage: true });
});
