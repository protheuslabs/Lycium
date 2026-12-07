import { expect, test } from "@playwright/test";

test("opens the About Us mission from the site footer", async ({ page }) => {
  await page.goto("/Lycium/catalog");
  await page.getByRole("link", { name: "About us" }).click();
  await expect(page).toHaveURL(/\/Lycium\/about\/?$/);
  await expect(page.getByRole("heading", { name: "Education for a Changing World" })).toBeVisible();
  await expect(page.getByText("Our mission is to make rigorous, structured education universally accessible, empowering people to genuinely understand, master, and apply knowledge throughout their lives.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "We believe that" })).toBeVisible();
  await expect(page.locator(".about-document .legal-section li")).toHaveCount(5);
  await expect(page.getByText("Knowledge is abundant. Understanding should be too.")).toBeVisible();
});
