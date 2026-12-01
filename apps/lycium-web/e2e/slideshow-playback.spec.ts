import { expect, test } from "@playwright/test";

test("presentation playback supports keyboard navigation, fade transitions, and exit", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByRole("button", { name: "New slide" }).first().click();
  await page.getByRole("combobox", { name: "Slide transition" }).selectOption("fade");
  await page.getByRole("button", { name: "Present from beginning" }).click();

  const playback = page.getByRole("region", { name: "Presentation playback" });
  await expect(playback.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(playback.getByText("2 / 2")).toBeVisible();
  await expect(playback.locator(".slideshow-present-slide")).toHaveClass(/is-fade/);
  await page.keyboard.press("ArrowLeft");
  await expect(playback.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(playback).toHaveCount(0);
});
