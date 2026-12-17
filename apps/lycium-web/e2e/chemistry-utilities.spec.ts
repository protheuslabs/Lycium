import { expect, test } from "@playwright/test";

test("chemistry utility routes calculate known results and reject invalid entries", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/molar-mass");
  await expect(page.getByRole("heading", { name: "Molar Mass" })).toBeVisible();
  await expect(page.locator(".utility-chem-result output")).toHaveText("18.015 g/mol");
  await expect(page.locator(".utility-mass-row")).toHaveCount(2);
  await expect(page.getByText(/2 atoms/)).toBeVisible();
  await expect(page.locator(".utility-mass-breakdown")).toContainText("O");
  await page.goto("/Lycium/utilities/element-lookup");
  await expect(page.locator(".utility-element-card")).toContainText("Electron configuration");
  await page.getByRole("link", { name: /Explore in Atom Studio/ }).click();
  await expect(page).toHaveURL(/\/tools\/atom\?element=O/);
  await expect(page.getByText("Oxygen", { exact: true })).toBeVisible();
  await page.goto("/Lycium/utilities/molar-mass?q=Ca%28OH%292");
  await expect(page.getByLabel("Chemical formula")).toHaveValue("Ca(OH)2");
  await expect(page.locator(".utility-chem-result output")).toContainText("g/mol");
  await page.getByLabel("Chemical formula").fill("H0O");
  await expect(page.locator(".utility-chemistry [role='alert']")).toBeVisible();

  await page.goto("/Lycium/utilities/mole-mass");
  await expect(page.locator(".utility-chem-result output")).toContainText("1.0000 mol");
  await expect(page.locator(".utility-dimensional-chain")).toBeVisible();
  await expect(page.locator(".utility-dimensional-chain")).toContainText("18.015");
  await page.goto("/Lycium/utilities/molarity");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.50000 mol/L");
  await page.getByLabel("Calculate from").selectOption("mass");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.49999 mol/L");
  await expect(page.locator(".utility-finance-detail")).toContainText("0.49999 mol solute");
  await page.getByLabel("Solution volume (L)").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toBeVisible();
  await page.goto("/Lycium/utilities/dilution");
  await expect(page.locator(".utility-chem-result output")).toHaveText("V₁ = 0.10000");
  await expect(page.locator(".utility-dilution-visual")).toContainText("Added solvent");
  await expect(page.locator(".utility-dilution-visual")).toContainText("0.9 L");
  await page.goto("/Lycium/utilities/equation-balancer");
  await expect(page.locator(".utility-chem-result output")).toHaveText("2H₂ + O₂ → 2H₂O");
  await expect(page.locator(".utility-atom-conservation-grid")).toContainText("2 / 1");
  await expect(page.locator(".utility-atom-conservation-grid")).toContainText("4 / 4");
  await page.getByLabel("Unbalanced equation").fill("H2 -> H2 + O2");
  await expect(page.locator(".utility-chem-result output")).toContainText("positive balancing solution");
});

test("chemistry utilities are searchable and usable in the Quick Tools popup", async ({ page }) => {
  await page.goto("/Lycium/tools/molecule/");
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
  await fractionDialog.getByRole("button", { name: "Back to Quick Tools" }).click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("matrix calculator");
  await page.getByRole("button", { name: "Open Matrix Calculator", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Matrix Calculator" }).locator(".utility-chem-result output")).toContainText("19");
});

test("analysis utilities produce reference results and report invalid cases", async ({ page }) => {
  await page.goto("/Lycium/utilities/simultaneous-equations");
  await expect(page.locator(".utility-chem-result output")).toHaveText("x1 = 1; x2 = 2");
  await page.getByLabel("Row 2 x1 coefficient").fill("2");
  await page.getByLabel("Row 2 x2 coefficient").fill("2");
  await page.getByLabel("Row 2 constant").fill("7");
  await expect(page.locator(".utility-chem-result output")).toHaveText("No solution.");

  await page.goto("/Lycium/utilities/matrix-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText(/19\s+22\s+43\s+50/);
  await page.getByLabel("Operation").selectOption("inverse");
  await expect(page.locator(".utility-chem-result output")).toHaveText(/-2\s+1\s+1\.5\s+-0\.5/);

  await page.goto("/Lycium/utilities/vector-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("90°");
  await expect(page.getByRole("img", { name: /Coordinate diagram showing vector A/ })).toBeVisible();
  await page.getByLabel("Operation").selectOption("cross");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0, 0, 1");

  await page.goto("/Lycium/utilities/descriptive-statistics");
  await expect(page.locator(".utility-chem-result output")).toContainText("Mean: 5");
  await expect(page.locator(".utility-chem-result output")).toContainText("Population variance: 4");
  await expect(page.getByRole("img", { name: /Box plot: minimum/ })).toBeVisible();
  await page.getByLabel("Data values").fill("1,2,3,4,5,6,7,30");
  await expect(page.getByRole("img", { name: /1 outliers/ })).toBeVisible();

  await page.goto("/Lycium/utilities/correlation-regression");
  await expect(page.getByRole("img", { name: /Observed values and linear fit/ })).toBeVisible();
  await page.getByLabel("Paired numeric data (CSV with x,y columns)").fill("x,y\n1,3\n2,5\n3,7");
  await expect(page.getByRole("img", { name: /3 data points/ })).toBeVisible();

  await page.goto("/Lycium/utilities/probability-distributions");
  await expect(page.locator(".utility-math-value output").nth(0)).toHaveText("0.24197072");
  await expect(page.getByRole("img", { name: /Normal probability distribution graph/ })).toBeVisible();
  await page.locator(".utility-chemistry select").selectOption("binomial");
  await expect(page.locator(".utility-math-value output").nth(0)).toHaveText("0.24609375");
  await expect(page.getByRole("img", { name: /Binomial probability distribution graph/ })).toBeVisible();
  await page.locator(".utility-chemistry select").selectOption("normal");
  await page.getByLabel("Standard deviation (σ)", { exact: true }).fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("greater than zero");
});

test("analysis utility layouts fit desktop and narrow viewports", async ({ page }) => {
  for (const utility of ["simultaneous-equations", "matrix-calculator", "vector-calculator", "descriptive-statistics", "correlation-regression", "probability-distributions"]) {
    await page.goto(`/Lycium/utilities/${utility}`);
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    await expect.poll(() => page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth), { message: `${utility} should not overflow horizontally` }).toBe(true);
  }
});

test("chemistry reference utilities calculate, explain assumptions, and surface invalid inputs", async ({ page }) => {
  await page.goto("/Lycium/utilities/empirical-formula");
  await expect(page.locator(".utility-chem-result output")).toHaveText("CH2O");
  await expect(page.locator(".utility-chem-table-wrap table")).toContainText("Mole ratio");
  await page.getByLabel("Composition type").selectOption("mass");
  await expect(page.getByRole("textbox", { name: "Element masses (g)" })).toBeVisible();
  await page.getByLabel("Element symbols (same order)").fill("H, O");
  await page.getByRole("textbox", { name: "Element masses (g)" }).fill("2, 16");
  await expect(page.locator(".utility-chem-result output")).toHaveText("H2O");

  await page.goto("/Lycium/utilities/ideal-gas-law");
  await expect(page.locator(".utility-chem-result output")).toHaveText("100.7706 kPa");
  await page.getByLabel("Pressure unit").selectOption("atm");
  await expect(page.locator(".utility-chem-result output")).toContainText("atm");
  await page.getByLabel("Pressure unit").selectOption("kPa");
  await page.getByLabel("Volume (L)").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("greater than zero");

  await page.goto("/Lycium/utilities/ph-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("pH = 10");
  await expect(page.locator(".utility-ph-scale")).toContainText("Basic");
  await page.getByLabel("Solve for").selectOption("hydrogen");
  await page.getByLabel("[H⁺] (mol/L)").fill("0");
  await expect(page.locator(".utility-chemistry [role='alert']")).toContainText("greater than zero");

  await page.goto("/Lycium/utilities/half-life-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("25");
  await expect(page.getByRole("img", { name: /Exponential decay/ })).toBeVisible();

  await page.goto("/Lycium/utilities/physical-constants");
  await expect(page.getByText("299,792,458", { exact: false })).toBeVisible();
  await page.getByLabel("Search constants").fill("Planck");
  await expect(page.getByText("6.62607015 × 10⁻³⁴", { exact: false })).toBeVisible();
  await expect(page.getByText("Elementary charge")).toHaveCount(0);

  await page.goto("/Lycium/tools/molecule/");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("ideal gas law");
  await page.getByRole("button", { name: "Open Ideal Gas Law Calculator", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Ideal Gas Law Calculator" }).locator(".utility-chem-result output")).toHaveText("100.7706 kPa");
});

test("chemistry reference utility pages fit mobile viewports", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const utility of ["empirical-formula", "ideal-gas-law", "ph-calculator", "half-life-calculator", "physical-constants"]) {
    await page.goto(`/Lycium/utilities/${utility}`);
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    await expect.poll(() => page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth), { message: `${utility} should not overflow horizontally` }).toBe(true);
  }
});

test("engineering utilities solve circuit values and decode resistor bands", async ({ page }) => {
  await page.goto("/Lycium/utilities/ohms-law");
  await expect(page.locator(".utility-chem-result output")).toHaveText("12 V");
  await expect(page.getByRole("img", { name: /Series circuit using V = I times R/ })).toBeVisible();
  await page.getByLabel("Solve for").selectOption("current");
  await page.getByLabel("Voltage (V)").fill("12");
  await expect(page.locator(".utility-chem-result output")).toHaveText("2 A");

  await page.goto("/Lycium/utilities/resistor-color-code");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1 kΩ ±5%");
  await page.getByRole("button", { name: /Band 1: Brown/ }).click();
  await expect(page.locator(".utility-chem-result output")).toHaveText("2 kΩ ±5%");
  await page.getByLabel("Resistor bands").selectOption("6");
  await expect(page.locator(".utility-chem-result output")).toContainText("ppm/°C");

  await page.goto("/Lycium/utilities/resistance-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("30 Ω");
  await expect(page.getByRole("img", { name: /Series circuit with 2 resistors/ })).toBeVisible();
  await page.getByLabel("Configuration").selectOption("parallel");
  await expect(page.locator(".utility-chem-result output")).toHaveText("6.666667 Ω");
  await expect(page.getByRole("img", { name: /Parallel circuit with 2 branches/ })).toBeVisible();

  await page.goto("/Lycium/utilities/voltage-divider");
  await expect(page.locator(".utility-chem-result output")).toHaveText("8 V");
  await expect(page.getByRole("img", { name: /Voltage divider: input 12 V/ })).toBeVisible();
  await page.goto("/Lycium/utilities/electrical-power");
  await expect(page.locator(".utility-chem-result output")).toHaveText("24 W");
  await page.getByLabel("Current unit").selectOption("m");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0.024 W");
});

test("engineering utilities fit narrow screens and retain direct routes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 812 });
  for (const utility of ["ohms-law", "resistor-color-code", "resistance-calculator", "voltage-divider", "electrical-power", "kinematics-calculator", "torque-calculator", "stress-strain-calculator", "reynolds-number", "number-base-converter", "gpa-calculator", "weighted-grade-calculator", "final-exam-grade-calculator", "word-counter", "reading-time-estimator", "citation-formatter", "latex-equation-editor", "math-symbol-picker", "pomodoro-timer", "random-picker", "compound-interest", "loan-calculator", "break-even-calculator", "profit-margin-calculator", "net-present-value"]) {
    await page.goto(`/Lycium/utilities/${utility}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    await expect.poll(() => page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth), { message: `${utility} should not overflow horizontally` }).toBe(true);
  }
});

test("engineering mechanics and number utilities produce reference results", async ({ page }) => {
  await page.goto("/Lycium/utilities/kinematics-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("19.62 m/s");
  await expect(page.getByRole("img", { name: /Position vs\. time/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Velocity vs\. time/ })).toBeVisible();
  await page.getByLabel("Equation").selectOption("displacement");
  await expect(page.locator(".utility-chem-result output")).toHaveText("19.62 m");

  await page.goto("/Lycium/utilities/torque-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("5 N·m");
  await expect(page.getByRole("img", { name: /Torque diagram/ })).toBeVisible();
  await page.getByLabel("Angle between force and arm (°)").fill("0");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0 N·m");

  await page.goto("/Lycium/utilities/stress-strain-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Stress 10 MPa · Strain 0.0005 · E 20 GPa");
  await expect(page.getByRole("img", { name: /Tensile specimen/ })).toBeVisible();
  await page.goto("/Lycium/utilities/reynolds-number");
  await expect(page.locator(".utility-chem-result output")).toHaveText("10000 · Turbulent");
  await expect(page.locator(".utility-reynolds-scale")).toContainText("Turbulent flow");
  await page.goto("/Lycium/utilities/number-base-converter");
  await expect(page.locator(".utility-chem-result output")).toHaveText("FF");
  await page.getByLabel("From base").selectOption("2");
  await page.getByLabel("Whole number").fill("102");
  await expect(page.locator(".utility-chemistry p[role='alert']")).toContainText("not valid in base 2");
});

test("data utilities convert tables, generate seeded samples, and analyze paired data", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/roi-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("25.00% total ROI");
  await expect(page.locator(".utility-finance-detail")).toContainText("7.72% annualized");
  await page.goto("/Lycium/utilities/inflation-calculator");
  await expect(page.locator(".utility-chem-result output")).toHaveText("$134.39 future cost");
  await expect(page.locator(".utility-finance-detail")).toContainText("$74.41 purchasing power");
  await expect(page.getByRole("img", { name: /Price growth and purchasing power/ })).toBeVisible();

  await page.goto("/Lycium/utilities/csv-json-converter");
  await expect(page.getByLabel("JSON output")).toHaveValue(/"name": "Ada"/);
  await expect(page.getByLabel("JSON output")).toHaveValue(/"Uses commas, carefully"/);
  await page.getByRole("button", { name: "Reverse direction" }).click();
  await expect(page.getByLabel("CSV output")).toHaveValue(/"Said ""great work"""/);

  await page.goto("/Lycium/utilities/random-dataset-generator");
  const preview = page.getByLabel("CSV preview (first 10 rows)");
  const initialData = await preview.inputValue();
  await page.getByLabel("Seed").fill("different-seed");
  await expect(preview).not.toHaveValue(initialData);
  await page.getByLabel("Seed").fill("lycium-demo");
  await expect(preview).toHaveValue(initialData);

  await page.goto("/Lycium/utilities/correlation-regression");
  await expect(page.locator(".utility-chem-result output")).toHaveText(/^r = 0\.981/);
  await expect(page.getByText("y = 1.9000x + 0.0000")).toBeVisible();
});

test("finance and data utilities fit narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const utility of ["roi-calculator", "inflation-calculator", "csv-json-converter", "random-dataset-generator", "correlation-regression"]) {
    await page.goto(`/Lycium/utilities/${utility}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".utility-page-workspace")).toBeInViewport();
    await expect.poll(() => page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("chemistry utility inputs remain usable at a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/Lycium/utilities/dilution");
  await expect(page.getByLabel("Initial concentration (mol/L)")).toBeVisible();
  await expect(page.locator(".utility-page-workspace")).toBeInViewport();
  await expect.poll(() => page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
});
