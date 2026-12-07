import { expect, test } from "@playwright/test";

const standaloneStudios = [
  ["Atom Studio", "/Lycium/tools/atom"],
  ["Blackboard", "/Lycium/tools/blackboard"],
  ["Orvane", "/Lycium/tools/graph"],
  ["Molecule Studio", "/Lycium/tools/molecule"],
  ["Periodic Table", "/Lycium/tools/periodic-table"],
  ["Particle Studio", "/Lycium/tools/particle"],
  ["Practice Studio", "/Lycium/tools/practice"],
  ["Reaction Studio", "/Lycium/tools/reaction"],
  ["Flashcards", "/Lycium/tools/flashcards"],
  ["Slideshow", "/Lycium/tools/slideshow"],
] as const;

test("every standalone Studio shares Lycium navigation and workspace actions", async ({ page }) => {
  test.setTimeout(120_000);
  for (const [name, route] of standaloneStudios) {
    await page.goto(route);
    await expect(page.locator(".top-bar")).toBeVisible();
    if ((page.viewportSize()?.width ?? 1024) <= 900) await expect(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
    else await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quick Tools" })).toHaveCount(1);
    await expect(page.getByRole("link", { name: `Open ${name} in a new tab` })).toHaveAttribute("target", "_blank");
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth), `${name} should not overflow horizontally`).toBe(true);
  }
});

test("embedded Atom workspace does not receive standalone application chrome", async ({ page }) => {
  await page.goto("/Lycium/tools/atom/embed");
  await expect(page.locator(".top-bar")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Open Atom Studio in a new tab/ })).toHaveCount(0);
});
