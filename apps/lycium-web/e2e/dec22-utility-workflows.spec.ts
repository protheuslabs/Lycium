import { expect, test } from "@playwright/test";

test("Dice probability distinguishes rare and impossible outcomes", async ({page}) => {
  await page.goto("/Lycium/utilities/dice-simulator");
  await page.getByRole("button", {name:"d100", exact:true}).click();
  await page.getByLabel("Dice count").fill("20");
  await page.getByLabel("Target score").fill("2000");
  await expect(page.getByRole("status")).toContainText("<0.01%");
  await page.getByLabel("Target score").fill("2001");
  await expect(page.getByRole("status")).toContainText("0.00%");
  await page.getByLabel("Target score").fill("21");
  await expect(page.getByRole("status")).toContainText(">99.99%");
});
test("Large binomial calculations update graph and cumulative output", async ({page}) => {
  await page.goto("/Lycium/utilities/probability-distributions");
  await page.getByLabel("Distribution", {exact:true}).selectOption("binomial");
  await page.getByLabel("Number of trials (n)").fill("10000");
  await page.getByLabel("Successes (k)").fill("5000");
  await expect(page.getByRole("img", {name:/Binomial probability distribution graph/})).toHaveAttribute("aria-label", /0\.503989/);
});
test("ROI distinguishes cleared final value from total loss and supports missing duration", async ({page}) => {
  await page.goto("/Lycium/utilities/roi-calculator");
  const output = page.locator(".utility-chem-result output");
  await expect(output).toHaveText("25.00% total ROI");
  await page.getByLabel("Final value ($)").fill("");
  await expect(output).toHaveText("—");
  await page.getByLabel("Final value ($)").fill("0");
  await expect(output).toHaveText("-100.00% total ROI");
  await page.getByLabel("Investment duration (years, optional)").fill("");
  await expect(output).toHaveText("-100.00% total ROI");
  await expect(page.locator(".utility-finance-detail")).not.toContainText("CAGR");
});
test("Inflation distinguishes blank rate and duration from explicit zero", async ({page}) => {
  await page.goto("/Lycium/utilities/inflation-calculator");
  const output = page.locator(".utility-chem-result output");
  await page.getByLabel("Annual inflation rate (%)").fill("");
  await expect(output).toHaveText("—");
  await page.getByLabel("Annual inflation rate (%)").fill("0");
  await expect(output).toHaveText("$100.00 future cost");
  await page.getByLabel("Years", {exact:true}).fill("");
  await expect(output).toHaveText("—");
  await page.getByLabel("Years", {exact:true}).fill("0");
  await expect(output).toHaveText("$100.00 future cost");
});
