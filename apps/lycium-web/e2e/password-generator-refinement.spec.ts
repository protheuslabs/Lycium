import { expect, test } from "@playwright/test";

test("Password Generator guarantees the selected character sets and fits narrow screens", async ({ page }) => {
  await page.goto("/Lycium/utilities/password-generator");
  const output = page.locator(".password-result-value");
  await expect(output).toHaveText(/\S{20}/);
  const secret = await output.innerText();
  expect(secret).toMatch(/[A-Z]/);
  expect(secret).toMatch(/[a-z]/);
  expect(secret).toMatch(/\d/);
  expect(Array.from("!@#$%^&*()-_=+[]{};:,.<>?").some(char => secret.includes(char))).toBe(true);
  await expect(page.getByRole("checkbox", { name: "Require at least one character from each selected set" })).toBeChecked();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.evaluate(() => document.documentElement.clientWidth));
});
