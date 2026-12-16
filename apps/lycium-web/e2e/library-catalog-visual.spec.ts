import { expect, test } from "@playwright/test";

for (const width of [1920, 1440, 1024, 768, 390]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Library catalog surfaces at ${width}px in ${theme}`, async ({ page }, info) => {
      test.skip(info.project.name !== "chromium", "Explicit viewport matrix runs once.");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.addInitScript(value => localStorage.setItem("lycium-theme-mode", value), theme);
      await page.goto("/Lycium/library?view=catalog");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { name: "All publications" })).toBeVisible();
      const capture = async (name: string) => {
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({ path: info.outputPath(`${name}-${width}-${theme}.png`), animations: "disabled" });
      };
      await capture("catalog-grid");
      const alignment = await page.evaluate(() => {
        const grid = document.querySelector(".library-book-grid");
        const first = grid?.querySelector(".library-book-card");
        if (!grid || !first) return null;
        return { grid: grid.getBoundingClientRect().left, first: first.getBoundingClientRect().left };
      });
      if (alignment) expect(Math.abs(alignment.first - alignment.grid)).toBeLessThanOrEqual(1);
      await page.getByRole("button", { name: /list view/i }).click();
      await capture("catalog-list");
      await page.goto("/Lycium/library?view=catalog&tab=my-library");
      await expect(page.getByRole("heading", { name: "My Library", level: 1 })).toBeVisible();
      await capture("my-library");
      await page.goto("/Lycium/library/subject?subject=Chemistry");
      await expect(page.getByRole("heading", { name: "Chemistry", exact: true })).toBeVisible();
      await capture("subject");
    });
  }
}
