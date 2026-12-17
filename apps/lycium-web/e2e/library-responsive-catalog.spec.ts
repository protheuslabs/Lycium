import { expect, test } from "@playwright/test";

test("Library subject navigation wraps without horizontal overflow", async ({ page }) => {
  await page.goto("/Lycium/library/?view=catalog");
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();

  const subjects = page.getByRole("combobox", { name: "Filter by subject" });
  await expect(subjects).toBeVisible();

  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const subjectOverflow = await subjects.evaluate(element => element.getBoundingClientRect().right > window.innerWidth + 1);
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(subjectOverflow, `subject controls overflow at ${width}px`).toBe(false);
    expect(pageOverflow, `Library page overflows at ${width}px`).toBe(false);
  }
});
