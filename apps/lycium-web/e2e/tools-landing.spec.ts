import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`public Tools landing stays discoverable in ${theme} theme`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem("lycium-theme-mode", value), theme);
    await page.goto("/Lycium/tools/");

    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe(theme);
    await expect(page.getByRole("heading", { name: "Everything you need to study." })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Search tools" })).toBeVisible();
    const popularTools = page.getByRole("navigation", { name: "Popular study tools" });
    await expect(popularTools.getByRole("link")).toHaveCount(9);
    for (const label of ["Focus Timer", "Flashcards", "Graphing Calculator", "Molecule Studio", "GPA Calculator", "Equation Balancer", "Periodic Table", "Study Radio", "Scientific Calculator"]) {
      await expect(popularTools.getByRole("link", { name: label })).toBeVisible();
    }
    await expect(page.getByText("Free · No account required for public tools")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Explore tools" })).toBeVisible();

    const viewport = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
    expect(viewport.documentWidth).toBeLessThanOrEqual(viewport.width);
  });
}
