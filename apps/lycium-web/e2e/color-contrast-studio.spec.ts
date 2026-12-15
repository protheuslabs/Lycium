import { expect, test } from "@playwright/test";

test("withholds misleading contrast results until both hex colors are valid", async ({ page }) => {
  await page.goto("/Lycium/utilities/color-contrast-studio");
  const foreground = page.getByRole("textbox", { name: "Foreground hex" });
  const background = page.getByRole("textbox", { name: "Background hex" });
  const copy = page.getByRole("button", { name: "Copy CSS variables" });
  await expect(page.getByText("WCAG Contrast Ratio")).toBeVisible();
  await foreground.fill("#zzzzzz");
  await expect(foreground).toHaveAttribute("aria-invalid", "true");
  await expect(foreground).toHaveAccessibleDescription("Enter a valid 3- or 6-digit hex color for the foreground.");
  await expect(page.getByText("WCAG Contrast Ratio")).toHaveCount(0);
  await expect(copy).toBeDisabled();
  await expect(page.getByRole("button", { name: "Swap fg/bg" })).toBeDisabled();

  await foreground.fill("#666");
  await background.fill("#fff");
  await expect(page.getByText("WCAG Contrast Ratio")).toBeVisible();
  await expect(page.locator("output")).toHaveText("5.74:1");
  await expect(page.getByText("AAA Normal (≥ 7.0:1) / AAA Large (≥ 4.5:1)").locator("..")).toContainText("Fail / Pass");
  await expect(copy).toBeEnabled();
});

test("Quick Tools withholds misleading contrast results for an invalid background", async ({ page }) => {
  await page.goto("/Lycium/utilities/color-contrast-studio");
  const trigger = page.getByRole("button", { name: "Quick Tools", exact: true });
  // Synthetic session only for the local Quick Tools shell, never a real login.
  await expect.poll(async () => {
    await page.evaluate(() => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId: "contrast-test", email: "contrast@example.test",
        accessToken: "test", refreshToken: "test", expiresAt: Date.now() + 3_600_000,
      }));
      window.dispatchEvent(new Event("lycium:supabase-course-session-changed"));
    });
    return trigger.isVisible();
  }).toBe(true);
  await trigger.click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("Color Palette and Contrast Studio");
  await page.getByRole("button", { name: "Open Color Palette and Contrast Studio", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Color Palette and Contrast Studio" });
  const background = dialog.getByRole("textbox", { name: "Background hex" });
  await background.fill("");
  await expect(background).toHaveAccessibleDescription("Enter a valid 3- or 6-digit hex color for the background.");
  await expect(dialog.getByRole("button", { name: "Copy CSS variables" })).toBeDisabled();
  await expect(dialog.getByText("WCAG Contrast Ratio")).toHaveCount(0);
  await background.fill("fff");
  await expect(dialog.getByText("WCAG Contrast Ratio")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copy CSS variables" })).toBeEnabled();
  await expect(page).toHaveURL(/\/utilities\/color-contrast-studio\/?$/);
});
