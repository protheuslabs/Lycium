import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`public Tools landing stays discoverable in ${theme} theme`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem("lycium-theme-mode", value), theme);
    await page.goto("/Lycium/tools/");

    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe(theme);
    await expect(page.getByRole("heading", { level: 1, name: "Powerful tools for whatever you're working on." })).toBeVisible();
    const search = page.getByRole("searchbox", { name: "Search tools" });
    await expect(search).toBeVisible();
    const featured = page.locator(".tools-featured-track");
    await expect(featured).toBeVisible();
    await expect(featured.getByRole("link", { name: /Orvane/ })).toHaveAttribute("href", /tools\/graph/);
    await expect(page.getByRole("group", { name: "Filter by tool type" }).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    await search.fill("Periodic Table");
    await expect(page.getByRole("link", { name: /Periodic Table/ }).first()).toHaveAttribute("href", /tools\/periodic-table/);
    await search.clear();
    await expect(featured).toBeVisible();

    const viewport = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
    expect(viewport.documentWidth).toBeLessThanOrEqual(viewport.width);
  });
}
