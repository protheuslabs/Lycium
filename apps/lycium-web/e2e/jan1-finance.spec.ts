import { expect, test } from "@playwright/test";

test("compound projections reflect deposit timing and interest earned", async ({ page }) => {
  await page.goto("/Lycium/utilities/compound-interest");
  const tool = page.getByRole("region", { name: "Compound Interest Calculator", exact: true });
  await tool.getByLabel("Initial balance ($)", { exact: true }).fill("1000");
  await tool.getByLabel("Contribution each period ($)", { exact: true }).fill("100");
  await tool.getByLabel("Annual interest rate (%)", { exact: true }).fill("12");
  await tool.getByLabel("Years", { exact: true }).fill("1");
  await tool.getByRole("combobox", { name: "Compounding and contribution frequency", exact: true }).selectOption("1");
  await expect(tool.locator("output")).toHaveText("$1,220.00");
  await expect(tool.locator(".utility-finance-detail")).toContainText("$120.00 interest earned");
  await tool.getByRole("combobox", { name: "Contribution timing", exact: true }).selectOption("beginning");
  await expect(tool.locator("output")).toHaveText("$1,232.00");
  await expect(tool.locator(".utility-finance-detail")).toContainText("$132.00 interest earned");
  await expect(tool.getByRole("img", { name: /Total balance: 1000, 1232/ })).toBeVisible();
  await tool.getByLabel("Annual interest rate (%)", { exact: true }).fill("0");
  await expect(tool.locator(".utility-finance-detail")).toContainText("$0.00 interest earned");
});

test("fractional-cent break-even sales and contributions remain exact", async ({ page }) => {
  await page.goto("/Lycium/utilities/break-even-calculator");
  const tool = page.getByRole("region", { name: "Break-even Calculator", exact: true });
  await tool.getByLabel("Fixed costs ($)", { exact: true }).fill("0.001");
  await tool.getByLabel("Variable cost per unit ($)", { exact: true }).fill("0.008");
  await tool.getByLabel("Selling price per unit ($)", { exact: true }).fill("0.009");
  await expect(tool.locator("output")).toHaveText("1 units");
  await expect(tool.locator(".utility-finance-detail")).toContainText("Contribution per unit: $0.001");
  await tool.getByLabel("Fixed costs ($)", { exact: true }).fill("0.0011");
  await expect(tool.locator("output")).toHaveText("2 units");
});

test("target price rounds up and separate markup mode preserves distinct values", async ({ page }) => {
  await page.goto("/Lycium/utilities/profit-margin-calculator");
  const tool = page.getByRole("region", { name: "Profit Margin and Markup Calculator", exact: true });
  await tool.getByRole("combobox", { name: "Calculation", exact: true }).selectOption("target");
  await tool.getByLabel("Target margin (%)", { exact: true }).fill("10");
  await expect(tool.locator("output")).toHaveText("Required price $111.12 · Profit $11.12");
  await tool.getByRole("combobox", { name: "Calculation", exact: true }).selectOption("markup");
  await tool.getByLabel("Target markup (%)", { exact: true }).fill("150");
  await expect(tool.locator("output")).toHaveText("Required price $250.00 · Profit $150.00");
  await tool.getByLabel("Target markup (%)", { exact: true }).fill("");
  await expect(tool.locator("output")).toContainText("Enter cost and target markup");
  await tool.getByRole("combobox", { name: "Calculation", exact: true }).selectOption("target");
  await expect(tool.getByLabel("Target margin (%)", { exact: true })).toHaveValue("10");
});

test("editable NPV rows maintain missing-period identity and discounted values", async ({ page }) => {
  await page.goto("/Lycium/utilities/net-present-value");
  const tool = page.locator(".utility-chemistry");
  const flows = tool.getByLabel("Cash flows by period", { exact: false });
  await flows.fill("-1000, 550, 605");
  await tool.getByLabel("Discount rate per period (%)", { exact: true }).fill("10");
  await expect(tool.locator('[aria-label="Present value for period 0"]')).toHaveText("-$1,000.00");
  await expect(tool.locator('[aria-label="Present value for period 2"]')).toHaveText("$500.00");
  const first = tool.getByLabel("Cash flow for period 1", { exact: true });
  await first.fill("");
  await expect(first).toHaveValue("");
  await expect(tool.getByRole("alert")).toContainText("every period");
  await expect(tool.locator("output")).toHaveText("— NPV");
  await expect(tool.getByLabel("Cash flow for period 2", { exact: true })).toHaveValue("605");
  await first.fill("0");
  await expect(flows).toHaveValue("-1000, 0, 605");
  await expect(tool.locator("output")).toHaveText("-$500.00 NPV");
  await expect(tool.locator('[aria-label="Present value for period 1"]')).toHaveText("$0.00");
  await expect(tool.locator('[aria-label="Present value for period 2"]')).toHaveText("$500.00");
});
