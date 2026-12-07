import { expect, test } from "@playwright/test";

test("chemistry utility routes calculate known results and reject invalid entries", async ({ page }) => {
  await page.goto("/Lycium/utilities/molar-mass");
  await expect(page.getByRole("heading", { name: "Molar Mass" })).toBeVisible();
  await expect(page.locator(".utility-chem-result output")).toHaveText("18.015 g/mol");
  await page.goto("/Lycium/utilities/molar-mass?q=Ca%28OH%292");
  await expect(page.getByLabel("Chemical formula")).toHaveValue("Ca(OH)2");
  await expect(page.locator(".utility-chem-result output")).toContainText("g/mol");
  await page.getByLabel("Chemical formula").fill("H0O");
  await expect(page.locator(".utility-chemistry [role='alert']")).toBeVisible();

  await page.goto("/Lycium/utilities/mole-mass");
  await expect(page.locator(".utility-chem-result output")).toContainText("1.0000 mol");
  await page.goto("/Lycium/utilities/molarity");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.50000 mol/L");
  await page.getByLabel("Solution volume (L)").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toBeVisible();
  await page.goto("/Lycium/utilities/dilution");
  await expect(page.locator(".utility-chem-result output")).toHaveText("V₁ = 0.10000");
  await page.goto("/Lycium/utilities/equation-balancer");
  await expect(page.locator(".utility-chem-result output")).toHaveText("2H₂ + O₂ → 2H₂O");
  await page.getByLabel("Unbalanced equation").fill("H2 -> H2 + O2");
  await expect(page.locator(".utility-chem-result output")).toContainText("positive balancing solution");
});

test("chemistry utilities are searchable and usable in the Quick Tools popup", async ({ page }) => {
  await page.goto("/Lycium/utilities/scientific-calculator");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("molar mass");
  await page.getByRole("button", { name: "Open Molar Mass", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Molar Mass" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".utility-chem-result output")).toHaveText("18.015 g/mol");
  await dialog.getByLabel("Chemical formula").fill("CO2");
  await expect(dialog.locator(".utility-chem-result output")).toHaveText("44.009 g/mol");
  await dialog.getByRole("button", { name: "Back to Quick Tools" }).click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("fraction calculator");
  await page.getByRole("button", { name: "Open Fraction Calculator", exact: true }).click();
  const fractionDialog = page.getByRole("dialog", { name: "Fraction Calculator" });
  await expect(fractionDialog.locator(".utility-chem-result output")).toHaveText("2 1/4 = 2.25");
});

test("math utilities calculate reference results and validate edge cases", async ({ page }) => {
  await page.goto("/Lycium/utilities/fraction-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("2 1/4 = 2.25");
  await page.getByLabel("Operation").selectOption("÷");
  await page.getByLabel("Second fraction").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("divide by zero");

  await page.goto("/Lycium/utilities/percentage-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("15");
  await page.getByLabel("Calculation").selectOption("change");
  await page.getByLabel("Starting value").fill("0");
  await page.getByLabel("Ending value").fill("5");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("undefined");

  await page.goto("/Lycium/utilities/scientific-notation?q=12000");
  await expect(page.getByLabel("Number")).toHaveValue("12000");
  await expect(page.getByText("12 × 10³")).toBeVisible();

  await page.goto("/Lycium/utilities/significant-figures");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1.23");
  await page.getByLabel("Operation").selectOption("count");
  await page.getByLabel("First value").fill("0.00340");
  await expect(page.locator(".utility-chem-result output")).toHaveText("3 significant figures");

  await page.goto("/Lycium/utilities/quadratic-solver");
  await expect(page.locator(".utility-chem-result output")).toHaveText("x = 2; x = 3");
  await page.getByLabel("b", { exact: true }).fill("0");
  await page.getByLabel("c", { exact: true }).fill("1");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.00000 + 1.00000i; 0.00000 − 1.00000i");
});

test("math utility layouts fit desktop and narrow viewports", async ({ page }) => {
  for (const utility of ["fraction-calculator", "percentage-calculator", "scientific-notation", "significant-figures", "quadratic-solver"]) {
    await page.goto(`/Lycium/utilities/${utility}`);
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth), `${utility} should not overflow horizontally`).toBe(true);
  }
});

test("chemistry utility inputs remain usable at a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/Lycium/utilities/dilution");
  await expect(page.getByLabel("Initial concentration (mol/L)")).toBeVisible();
  await expect(page.locator(".utility-page-workspace")).toBeInViewport();
  expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
});
