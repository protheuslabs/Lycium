import { expect, test } from "@playwright/test";

for (const width of [1920, 1440, 1024, 768, 390]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Library discover and detail at ${width}px in ${theme}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "Explicit viewport matrix runs once.");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.addInitScript(value => localStorage.setItem("lycium-theme-mode", value), theme);
      await page.goto("/Lycium/library");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(".library-discover-book").first()).toBeVisible({ timeout: 30_000 });
      const noOverflow = async () => {
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      };
      await noOverflow();
      await page.screenshot({ path: testInfo.outputPath(`discover-${width}-${theme}.png`), animations: "disabled" });
      const publicationId = await page.evaluate(async () => {
        const response = await fetch("/Lycium/library-data/manifest.json");
        const manifest = await response.json();
        return manifest.publications.find((item: { status: string }) => item.status === "published")?.id as string;
      });
      expect(publicationId).toBeTruthy();
      await page.goto(`/Lycium/library/publication?publication=${encodeURIComponent(publicationId)}`);
      await expect(page.locator(".library-publication-hero h1")).toBeVisible({ timeout: 30_000 });
      await noOverflow();
      if (width <= 768) {
        const title = await page.locator(".library-publication-summary h1").boundingBox();
        expect(title).not.toBeNull();
        expect(title!.x).toBeGreaterThanOrEqual(16);
        expect(title!.x + title!.width).toBeLessThanOrEqual(width - 15);
      }
      await page.screenshot({ path: testInfo.outputPath(`detail-${width}-${theme}.png`), animations: "disabled" });
    });
  }
}
