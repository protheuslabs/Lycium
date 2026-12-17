import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

test("builds, balances, and preserves a reaction across views", async ({ page }) => {
  await page.goto("/Lycium/tools/reaction");
  await expect(page.getByRole("heading", { name: "Construct and balance the reaction" })).toBeVisible();
  const paste = page.getByLabel("Paste equation");
  await paste.fill("C3H8 + O2 -> CO2 + H2O");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  const coefficient = page.getByRole("spinbutton", { name: "C3H8 coefficient", exact: true });
  await coefficient.fill("10000");
  await expect(coefficient).toHaveValue("9999");
  await coefficient.fill("1");
  const charge = page.getByLabel("charge").first();
  await charge.scrollIntoViewIfNeeded();
  await charge.fill("1.5");
  await expect(charge).toHaveValue("1");
  await charge.fill("0");
  await page.getByRole("button", { name: "Balance equation" }).click();
  await expect(page.getByText("Equation balanced with the smallest whole-number ratio.")).toBeVisible();
  await expect(page.getByText("Atoms and charge are conserved.")).toBeVisible();
  const oxygenCoefficient = page.getByRole("spinbutton", { name: "O2 coefficient", exact: true });
  await expect(oxygenCoefficient).toHaveValue("5");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(oxygenCoefficient).toHaveValue("1");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(oxygenCoefficient).toHaveValue("5");

  await page.getByRole("button", { name: "Particle View" }).click();
  await expect(page.getByRole("heading", { name: "See ratios, products, and leftovers" })).toBeVisible();
  await expect(page.getByText("C3H8").first()).toBeVisible();
  await page.getByRole("spinbutton", { name: "C3H8 Initial particles" }).fill("2");
  await page.getByRole("spinbutton", { name: "O2 Initial particles" }).fill("8");
  await expect(page.getByRole("button", { name: "Play reaction", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play reaction", exact: true }).click();
  await expect(page.getByText(/complete reaction batches/)).toBeVisible({ timeout: 6000 });

  await page.getByRole("button", { name: "Stoichiometry" }).click();
  await expect(page.getByRole("heading", { name: "Connect particle ratios to measurable quantities" })).toBeVisible();
  await page.getByLabel("C3H8 initial amount", { exact: true }).fill("2");
  await page.getByLabel("O2 initial amount", { exact: true }).fill("3");
  await expect(page.getByText("0.6 mol", { exact: true })).toBeVisible();
  await expect(page.getByText("O2", { exact: true }).last()).toBeVisible();
  await page.getByLabel("C3H8 initial amount", { exact: true }).fill("");
  await page.getByLabel("O2 initial amount", { exact: true }).fill("");
  await expect(page.getByText("Enter at least one reactant quantity.")).toBeVisible();
});

test("keeps all Reaction Studio views reachable on a phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Lycium/tools/reaction");
  await expect(page.getByRole("button", { name: "Equation Builder" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Particle View" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stoichiometry" })).toBeVisible();
  await page.getByRole("button", { name: "Particle View" }).click();
  await expect(page.getByRole("button", { name: "Play reaction", exact: true })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test("blocks zero-batch playback and keeps unsupported molecular graphs schematic", async ({ page }) => {
  await page.goto("/Lycium/tools/reaction");
  await page.getByRole("button", { name: "Particle View" }).click();
  const quantities = page.locator(".reaction-quantity-controls input");
  await quantities.nth(0).fill("0");
  await quantities.nth(1).fill("0");
  const play = page.getByRole("button", { name: "Play reaction" });
  await expect(play).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "Add enough reactant particles" })).toBeVisible();

  await page.getByRole("button", { name: "Equation Builder" }).click();
  await page.getByLabel("Paste equation").fill("S8(s) + 8 O2(g) -> 8 SO2(g)");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  await page.getByRole("button", { name: "Particle View" }).click();
  const newQuantities = page.locator(".reaction-quantity-controls input");
  await newQuantities.nth(0).fill("1");
  await newQuantities.nth(1).fill("8");
  await expect(page.locator('.reaction-particle[data-representation="formula"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Play reaction" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Schematic group transition" })).toBeVisible();
  await expect(page.locator(".reaction-mapped-water")).toHaveCount(0);
  await expect(page.getByText("1 complete reaction batches.")).toBeVisible({ timeout: 6000 });
});

test("plays, pauses, resumes, replays, and resets the mapped water example", async ({ page }, testInfo) => {
  await page.goto("/Lycium/tools/reaction");
  await page.getByRole("button", { name: "Particle View" }).click();
  await expect(page.getByRole("heading", { name: "See ratios, products, and leftovers" })).toBeVisible();
  const fixtureDirectory = resolve(process.cwd(), "../../docs/course-production/fixtures");
  mkdirSync(fixtureDirectory, { recursive: true });
  const fixtureName = `reaction-water-${testInfo.project.name}`;
  await page.screenshot({ path: join(fixtureDirectory, `${fixtureName}-resting.png`), fullPage: true });
  await expect(page.locator(".reaction-quantity-controls input").first()).toHaveValue("5");
  // Observe the transient transform before playback starts, even when CI is slow.
  await page.evaluate(() => {
    const state = window as Window & { mappedTransformAtomCount?: number };
    const observer = new MutationObserver(() => {
      const element = document.querySelector(".reaction-mapped-water[data-phase='transform']");
      if (element) {
        state.mappedTransformAtomCount = element.querySelectorAll(".reaction-map-atom").length;
        observer.disconnect();
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-phase"] });
  });
  await page.getByLabel("Reaction playback speed").selectOption("1.5");
  await page.getByRole("button", { name: "Play reaction" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { mappedTransformAtomCount?: number }).mappedTransformAtomCount)).toBe(6);
  await expect(page.getByText("2 complete reaction batches.")).toBeVisible({ timeout: 6000 });
  await page.screenshot({ path: join(fixtureDirectory, `${fixtureName}-transformed.png`), fullPage: true });
  await expect(page.locator(".reaction-inventory-group").first()).toContainText("× 1");
  await page.getByRole("button", { name: "Replay reaction" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: "Reset animation" }).click();
  await expect(page.getByRole("button", { name: "Play reaction" })).toBeVisible();
  await expect(page.locator(".reaction-quantity-controls input").first()).toHaveValue("5");
});

