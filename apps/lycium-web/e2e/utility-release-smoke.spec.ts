import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

// Keep one route per smoke test so a failure cannot silently skip later tools.
test("fraction-calculator adds mixed fractions and rejects division by zero", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/fraction-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("2 1/4 = 2.25");
  await page.getByLabel("Operation").selectOption("÷");
  await page.getByLabel("Second fraction").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("divide by zero");
});

test("percentage-calculator calculates percentages and rejects a zero change baseline", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/percentage-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("15");
  await page.getByLabel("Starting value").fill("0");
  await page.getByLabel("Ending value").fill("5");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("undefined");
});

test("percentage-calculator distinguishes blanks and the two zero-rate cases", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/percentage-calculator");
  const result = page.locator(".utility-chem-result output");
  const alert = page.locator(".utility-chemistry [role='alert']");
  await page.getByLabel("Base value").fill("");
  await expect(result).toHaveText("—");
  await expect(alert).toHaveText("Enter the base value.");
  await page.getByLabel("Base value").fill("0");
  await expect(result).toHaveText("0");
  await page.getByLabel("Part percentage (%)").fill("0");
  await expect(alert).toContainText("cannot produce a nonzero part");
  await page.getByLabel("Part value").fill("0");
  await expect(alert).toContainText("no unique original value");
  await expect(result).toHaveText("—");
});

test("scientific-notation loads a shared number and explains scientific notation", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/scientific-notation?q=12000");
  await expect(page.getByLabel("Number")).toHaveValue("12000");
  await expect(page.getByText("12 × 10³")).toBeVisible();
  await expect(page.getByText("Move the decimal 4 places left; the exponent is 4.")).toBeVisible();
});

test("significant-figures rounds, counts and explains ambiguous digits", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/significant-figures");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1.23");
  await page.getByLabel("Operation").selectOption("count");
  await page.getByRole("textbox", { name: "First value", exact: true }).fill("0.00340");
  await expect(page.locator(".utility-chem-result output")).toHaveText("3 significant figures");
  await expect(page.locator(".utility-sigfig-box")).toContainText("3 sig figs");
  await page.getByRole("textbox", { name: "First value", exact: true }).fill("1200");
  await expect(page.locator(".utility-sigfig-box")).toContainText("ambiguous");
});

test("quadratic-solver solves real and complex roots", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/quadratic-solver");
  await expect(page.locator(".utility-chem-result output")).toHaveText("x = 2; x = 3");
  await page.getByLabel("b", { exact: true }).fill("0");
  await page.getByLabel("c", { exact: true }).fill("1");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.00000 + 1.00000i; 0.00000 − 1.00000i");
});

test("significant-figures ignores pasted whitespace when measuring decimal precision", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/significant-figures");
  await page.getByLabel("Operation").selectOption("+");
  await page.getByLabel("First value", { exact: true }).fill(" 1.2 ");
  await page.getByLabel("Second value", { exact: true }).fill("2.34");
  await expect(page.locator(".utility-chem-result output")).toHaveText("3.5");
});

test("quadratic-solver separates actual roots and never treats a blank coefficient as zero", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/quadratic-solver");
  const result = page.locator(".utility-chem-result output");
  await page.getByLabel("a", { exact: true }).fill("2");
  await page.getByLabel("b", { exact: true }).fill("-6");
  await page.getByLabel("c", { exact: true }).fill("4");
  await expect(result).toHaveText("x = 1; x = 2");
  await expect(page.getByText("Two real roots separated by 1 along the x-axis.")).toBeVisible();
  await page.getByLabel("a", { exact: true }).fill("");
  await expect(result).toHaveText("—");
  await expect(page.locator(".utility-chemistry [role='alert']")).toHaveText("Enter coefficient a.");
  await expect(page.getByText(/Two real roots separated/)).toHaveCount(0);
  await page.getByLabel("a", { exact: true }).fill("0");
  await expect(result).toHaveText("x = 0.6666666667");
});

test("gpa-calculator computes GPA under both grading scales", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/gpa-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Current term GPA: 3.63");
  await page.getByLabel("Grading scale").selectOption("4.3");
  await page.getByLabel("Course grades (comma-separated)").fill("A+");
  await page.getByLabel("Course credits in matching order").fill("3");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Current term GPA: 4.3");
});

test("weighted-grade-calculator projects a grade and validates weights", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/weighted-grade-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("87%");
  await page.getByLabel("Projected score (%)").fill("100");
  await expect(page.getByText("Projected grade with category 1 at 100%: 91%")).toBeVisible();
  await page.getByLabel("Category weights (%)").fill("40, 50");
  await expect(page.locator(".utility-chemistry p[role='alert']")).toContainText("sum to 100 percent");
});

test("final-exam-grade-calculator flags an unreachable grade and shows the target table", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/final-exam-grade-calculator");
  await expect(page.locator(".utility-chem-result output")).toContainText("110% needed");
  await expect(page.locator(".utility-target-table tbody tr")).toHaveCount(4);
});

test("word-counter counts words and filters keyword frequencies", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/word-counter");
  await page.getByLabel("Text to count").fill("Three words here.\n\nTwo more!");
  await expect(page.locator(".utility-word-counts > div").first().locator("strong")).toHaveText("5");
  await page.getByLabel("Text to count").fill("The the apple apple and pear.");
  await expect(page.locator(".utility-keyword-frequency li").first()).toContainText("apple");
  await expect(page.locator(".utility-keyword-frequency li").first()).toContainText("2");
  await page.getByLabel("Exclude common words").check();
  await expect(page.locator(".utility-keyword-frequency ol")).not.toContainText("the");
});

test("reading-time-estimator reports reading and speaking times and applies a preset", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/reading-time-estimator");
  await expect(page.locator(".utility-word-counts > div").nth(0).locator("strong")).toHaveText("4 min 33 sec");
  await expect(page.locator(".utility-word-counts > div").nth(1).locator("strong")).toHaveText("7 min 42 sec");
  await page.getByRole("button", { name: "Careful study · 150 wpm" }).click();
  await expect(page.getByLabel("Reading rate (words/min)")).toHaveValue("150");
});

test("citation-formatter changes citation style", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/citation-formatter");
  await expect(page.locator(".utility-chem-result output")).toContainText("Lovelace, A. (1843)");
  await page.getByLabel("Citation style").selectOption("MLA");
  await expect(page.locator(".utility-chem-result output")).toContainText("Lovelace, Ada.");
});

test("latex-equation-editor renders edited LaTeX", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/latex-equation-editor");
  await expect(page.locator(".utility-latex-field math-field")).toBeVisible();
  await page.getByLabel("LaTeX source").fill("\\sqrt{x^2}");
  await expect.poll(()=>page.locator(".utility-latex-field math-field").evaluate(node=>(node as HTMLElement & {getValue:(format:string)=>string}).getValue("latex"))).toBe("\\sqrt{x^2}");
});

test("math-symbol-picker finds and selects capital omega", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/math-symbol-picker");
  await page.getByLabel("Search symbols").fill("capital omega");
  await page.getByRole("button", { name: "capital omega, Ω" }).click();
  await expect(page.locator(".utility-chem-result output")).toHaveText("Ω");
});

test("random-picker selects a result from the default entries", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/random-picker");
  await page.getByRole("button", { name: "Pick randomly" }).click();
  await expect(page.locator(".utility-chem-result output")).toHaveText(/Question [123]/);
});

test("compound-interest projects a balance at zero interest", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/compound-interest");
  await page.getByLabel("Contribution each period ($)").fill("0");
  await page.getByLabel("Annual interest rate (%)").fill("0");
  await page.getByRole("spinbutton", { name: "Years" }).fill("1");
  await expect(page.locator(".utility-chem-result output")).toHaveText("$1,000.00");
  await expect(page.getByRole("img", { name: /Projected balance over time/ })).toBeVisible();
});

test("loan-calculator shows a payment and all sixty schedule rows", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/loan-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("$386.66 / month");
  await page.getByText("Amortization schedule (60 payments)").click();
  await expect(page.getByRole("region", { name: "Loan amortization schedule" }).locator("tbody tr")).toHaveCount(60);
});

test("break-even-calculator shows the break-even quantity and chart", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/break-even-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1,250 units");
  await expect(page.getByRole("img", { name: /Revenue and total costs/ })).toBeVisible();
  await expect(page.getByText("Break-even 1250.0 units")).toBeVisible();
});

test("profit-margin-calculator calculates margins and rejects an impossible target", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/profit-margin-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Profit $25.00 · Margin 20.00% · Markup 25.00%");
  await page.getByLabel("Calculation").selectOption("target");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Required price $125.00 · Profit $25.00");
  await page.getByLabel("Target margin (%)").fill("100");
  const marginUtility = page.getByRole("region", { name: "Profit Margin and Markup Calculator", exact: true });
  await expect(marginUtility.getByRole("alert")).toContainText("up to (but not including) 100%");
});

test("net-present-value discounts the default cash flows", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/net-present-value");
  await expect(page.locator(".utility-chem-result output")).toHaveText("$17.63 NPV");
});

for (const utility of ["fraction-calculator", "percentage-calculator", "scientific-notation", "significant-figures", "quadratic-solver"]) {
  test(`${utility} workspace fits the project viewport`, async ({ page }) => {
    await openUtility(page, `/Lycium/utilities/${utility}`);
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth), `${utility} should not overflow horizontally`).toBe(true);
  });
}
