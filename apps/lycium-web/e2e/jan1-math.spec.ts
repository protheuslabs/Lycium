import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("calculator invalidates stale answers when expression or angle mode changes", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/scientific-calculator");
  const expression = page.getByRole("textbox", { name:"Calculator expression" });
  const output = page.locator(".utility-calculator-answer output");
  await expression.fill("sin(30)");
  await page.getByRole("button", { name:"Equals", exact:true }).click();
  await expect(output).toHaveText("0.5");
  await page.getByRole("button", { name:"RAD", exact:true }).click();
  await expect(output).toHaveCount(0);
  await expect(page.getByText("Press = to calculate")).toBeVisible();
  await expression.fill("2+3");
  await expression.press("Enter");
  await expect(output).toHaveText("5");
  await expression.fill("2+4");
  await expect(output).toHaveCount(0);
  await expect(page.getByRole("button", { name:"Copy result", exact:true })).toHaveCount(0);
  await expression.press("Enter");
  await expect(output).toHaveText("6");
});

test("calculator history restores the calculation's original angle mode", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/scientific-calculator");
  const expression = page.getByRole("textbox", { name:"Calculator expression" });
  await expression.fill("sin(30)");
  await expression.press("Enter");
  await page.getByRole("button", { name:"RAD", exact:true }).click();
  await expression.fill("2+3");
  await expression.press("Enter");
  await page.getByText("History (2)", { exact:true }).click();
  await page.getByRole("button", { name:/sin\(30\).*DEG/ }).click();
  await expect(expression).toHaveValue("sin(30)");
  await expect(page.getByRole("button", { name:"DEG", exact:true })).toHaveAttribute("aria-pressed","true");
  await expression.press("Enter");
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("0.5");
});

test("resizing a system keeps equation constants and adds independent zero-valued variables", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/simultaneous-equations");
  await page.getByRole("combobox", { name:"Number of variables", exact:true }).selectOption("3");
  await expect(page.getByLabel("Row 1 constant")).toHaveValue("3");
  await expect(page.getByLabel("Row 1 x3 coefficient")).toHaveValue("0");
  await expect(page.getByLabel("Row 3 x3 coefficient")).toHaveValue("1");
  await expect(page.locator(".utility-chem-result output")).toHaveText("x1 = 1; x2 = 2; x3 = 0");
  await page.getByRole("combobox", { name:"Number of variables", exact:true }).selectOption("2");
  await expect(page.getByLabel("Row 1 constant")).toHaveValue("3");
  await expect(page.locator(".utility-chem-result output")).toHaveText("x1 = 1; x2 = 2");
});

test("a zero-coefficient row with a tiny nonzero constant remains inconsistent", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/simultaneous-equations");
  await page.getByLabel("Row 2 x1 coefficient").fill("0");
  await page.getByLabel("Row 2 x2 coefficient").fill("0");
  await page.getByLabel("Row 2 constant").fill("1e-13");
  await expect(page.locator(".utility-chem-result output")).toHaveText("No solution.");
  await page.getByLabel("Row 2 constant").fill("0");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Infinitely many solutions.");
});

test("matrix determinant and inverse support disparate row magnitudes", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/matrix-calculator");
  await page.getByLabel("Matrix A row 1 column 1").fill("1e13");
  await page.getByLabel("Matrix A row 1 column 2").fill("0");
  await page.getByLabel("Matrix A row 2 column 1").fill("0");
  await page.getByLabel("Matrix A row 2 column 2").fill("1");
  await page.getByRole("combobox", { name:"Operation", exact:true }).selectOption("determinant");
  await expect(page.locator(".utility-chem-result output")).toHaveText("10000000000000");
  await page.getByRole("combobox", { name:"Operation", exact:true }).selectOption("inverse");
  await expect(page.locator(".utility-chem-result output")).toHaveText(/1e-13\s+0\s+0\s+1/);
});

test("significant figure arithmetic agrees with grouped digit analysis", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/significant-figures");
  const first = page.getByRole("textbox", { name:"First value", exact:true });
  await first.fill("1,234.50");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1.23e+3");
  await page.getByRole("combobox", { name:"Operation", exact:true }).selectOption("+");
  await first.fill("−1,234.50");
  await page.getByRole("textbox", { name:"Second value", exact:true }).fill("2.34");
  await expect(page.locator(".utility-chem-result output")).toHaveText("-1232.16");
  await first.fill("1,2");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("thousands separators");
  await expect(page.locator(".utility-chem-result output")).toHaveText("—");
});

test("scientific notation copies the selected output and clears invalid-copy controls", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
      writeText: async (text:string) => { sessionStorage.setItem("jan1-copied-notation",text); }
    }});
  });
  await openUtility(page, "/Lycium/utilities/scientific-notation");
  for (const [name, value] of [["standard", "0.00042"], ["scientific","4.2 × 10⁻⁴"], ["engineering","420 × 10⁻⁶"]]) {
    await page.getByRole("button", {name:`Copy ${name} notation`,exact:true}).click();
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("jan1-copied-notation"))).toBe(value);
  }
  await expect(page.locator(".utility-chemistry p[role=status]")).toContainText("Engineering notation copied.");
  await page.getByLabel("Number",{exact:true}).fill("bad");
  await expect(page.getByRole("button",{name:"Copy engineering notation",exact:true})).toHaveCount(0);
  await expect(page.locator(".utility-chemistry [role=alert]")).toBeVisible();
});

test("distribution inputs survive switching to compare another distribution", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/probability-distributions");
  const selection = page.getByRole("combobox", { name:"Distribution", exact:true });
  await page.getByLabel("Mean (μ)",{exact:true}).fill("12");
  await page.getByLabel("Value (x)",{exact:true}).fill("12");
  await page.getByLabel("Standard deviation (σ)",{exact:true}).fill("2");
  await selection.selectOption("binomial");
  await page.getByLabel("Number of trials (n)").fill("4");
  await page.getByLabel("Successes (k)").fill("2");
  await expect(page.locator(".utility-math-value output").nth(0)).toHaveText("0.375");
  await selection.selectOption("normal");
  await expect(page.getByLabel("Mean (μ)",{exact:true})).toHaveValue("12");
  await expect(page.getByLabel("Standard deviation (σ)",{exact:true})).toHaveValue("2");
  await expect(page.locator(".utility-math-value output").nth(0)).toHaveText("0.19947114");
  await selection.selectOption("binomial");
  await expect(page.getByLabel("Number of trials (n)")).toHaveValue("4");
  await expect(page.locator(".utility-math-value output").nth(0)).toHaveText("0.375");
});
