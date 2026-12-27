import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("pricing evaluates optional CAC and restores changed assumptions", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/pricing-simulator");
  await page.getByLabel("Customer acquisition cost ($, optional)").fill("80");
  await expect(page.getByText("5.00 months", {exact:true})).toBeVisible();
  await page.getByLabel("Monthly churn (%)").fill("0");
  await expect(page.getByText("Unavailable at zero churn or CAC", {exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Customer acquisition cost ($, optional)")).toHaveValue("80");
  await expect(page.getByLabel("Monthly churn (%)")).toHaveValue("0");
});
test("scenario planner evaluates normalized downside and restores edited outcomes", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/scenario-planner");
  await page.getByLabel("Outcome", {exact:true}).last().fill("-300");
  await expect(page.getByText(/Probability of loss: 20.0%/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Outcome", {exact:true}).last()).toHaveValue("-300");
  await expect(page.getByText(/Probability of loss: 20.0%/)).toBeVisible();
});
test("proposal quantities update total and invalid prices disable export", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/proposal-builder");
  await page.getByLabel("Quantity", {exact:true}).first().fill("2");
  await expect(page.getByText("Total: $6,500.00", {exact:true})).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", {name:"Download",exact:true}).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("proposal.md");
  const markdown=await readFile((await download.path())!, "utf8");
  expect(markdown).toContain("2 × $1,500.00 = $3,000.00");
  expect(markdown).toContain("**Total:** $6,500.00");
  await page.getByLabel("Quantity", {exact:true}).first().fill("");
  await expect(page.getByRole("button", {name:"Download",exact:true})).toBeDisabled();
});
test("weekly budget edits ledger and refuses missing income as zero", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/weekly-budget");
  await page.getByRole("button",{name:"Edit Groceries",exact:true}).click();
  await page.getByLabel("Edit expense amount").fill("90.25");
  await page.getByRole("button",{name:"Save expense"}).click();
  await expect(page.getByText("$115.25", {exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText("$115.25", {exact:true})).toBeVisible();
  await page.getByLabel("Weekly Income ($)").fill("");
  await expect(page.getByRole("button",{name:"Export CSV"})).toBeDisabled();
});
test("financial forecast capital multiplier changes projected cash and exposes net cash flow", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/financial-modeling");
  const capex = page.getByLabel("Base case capital multiplier");
  await expect(capex).toBeVisible();
  const row = page.locator(".financial-model-projection tbody tr").first();
  await expect(row.getByRole("cell").nth(4)).toContainText("2,000");
  await capex.fill("2");
  await expect(row.getByRole("cell").nth(4)).toContainText("4,000");
  await expect(page.getByRole("columnheader",{name:"Net cash flow"})).toBeVisible();
});
