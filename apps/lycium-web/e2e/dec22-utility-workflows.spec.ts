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
  await page.getByRole("combobox", {name:"Distribution", exact:true}).selectOption("binomial");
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

test("Corrected utility calculations also work in dark Quick Tools", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
  await page.goto("/Lycium/utilities/reading-time-estimator");
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("dark");
  await page.getByRole("button", {name:"Quick Tools", exact:true}).click();
  const open = async (name: string) => {
    await page.getByLabel("Search utilities").fill(name);
    await page.getByRole("button", {name:"Open " + name, exact:true}).click();
    return page.getByRole("dialog", {name, exact:true});
  };
  const dice = await open("Dice & Probability Simulator");
  await dice.getByRole("button", {name:"d100",exact:true}).click();
  await dice.getByLabel("Dice count").fill("20");
  await dice.getByLabel("Target score").fill("2000");
  await expect(dice.getByRole("status")).toContainText("<0.01%");
  await dice.getByRole("button", {name:"Back to Quick Tools"}).click();
  const distributions = await open("Probability Distribution Calculator");
  await distributions.getByRole("combobox",{name:"Distribution",exact:true}).selectOption("binomial");
  await distributions.getByLabel("Number of trials (n)").fill("10000");
  await distributions.getByLabel("Successes (k)").fill("5000");
  await expect(distributions.getByRole("img",{name:/Binomial probability distribution graph/})).toHaveAttribute("aria-label", /0\.503989/);
  await distributions.getByRole("button", {name:"Back to Quick Tools"}).click();
  const roi = await open("Return on Investment Calculator");
  await roi.getByLabel("Final value ($)").fill("");
  await expect(roi.locator("output")).toHaveText("—");
  await roi.getByLabel("Final value ($)").fill("0");
  await roi.getByLabel("Investment duration (years, optional)").fill("");
  await expect(roi.locator("output")).toHaveText("-100.00% total ROI");
  await roi.getByRole("button", {name:"Back to Quick Tools"}).click();
  const inflation = await open("Inflation Calculator");
  await inflation.getByLabel("Annual inflation rate (%)").fill("");
  await expect(inflation.locator("output")).toHaveText("—");
  await inflation.getByLabel("Annual inflation rate (%)").fill("0");
  await expect(inflation.locator("output")).toHaveText("$100.00 future cost");
});
