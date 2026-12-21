import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("NPV keeps the timeline lined up with pasted cash flows", async ({ page }) => {
  await page.goto("/Lycium/utilities/net-present-value");
  const flows = page.getByLabel("Cash flows by period", { exact: false });
  const rate = page.getByLabel("Discount rate per period (%)", { exact: true });
  await flows.fill("−1000; 300 400, 0");
  await expect(page.getByLabel("Cash flow for period 2")).toHaveValue("400");
  await page.getByLabel("Cash flow for period 2").fill("500");
  await expect(flows).toHaveValue("-1000, 300, 500, 0");
  await rate.fill("");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("Enter a discount rate");
  await rate.fill("0");
  await expect(page.locator("output")).toContainText("$200.00");
  await flows.fill("-1000,,500");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("every period");
});

test("Text Tools exports reordered lines without moving the terminal break", async ({ page }) => {
  await page.goto("/Lycium/utilities/text-tools");
  const input = page.getByLabel("Text transform input"), output = page.getByLabel("Transformed text");
  await input.fill("éclair\nEclair\n");
  await page.getByRole("button", { name: "Natural sort" }).click();
  await expect(output).toHaveValue("Eclair\néclair\n");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download", exact: true }).click()]);
  expect(await readFile((await download.path())!, "utf8")).toBe("Eclair\néclair\n");
  await input.fill("alpha\nbeta\n");
  await page.getByRole("button", { name: "Reverse lines" }).click();
  await expect(output).toHaveValue("beta\nalpha\n");
});

test("compound interest handles a zero-funded long term", async ({ page }) => {
  await page.goto("/Lycium/utilities/compound-interest");
  await page.getByLabel("Initial balance ($)", { exact: true }).fill("0");
  await page.getByLabel("Contribution each period ($)", { exact: true }).fill("0");
  await page.getByLabel("Annual interest rate (%)", { exact: true }).fill("1000");
  await page.getByLabel("Years", { exact: true }).fill("100");
  await page.getByLabel("Compounding and contribution frequency").selectOption("365");
  await expect(page.locator("output")).toHaveText("$0.00");
});

test("margin reports out-of-range values rather than Infinity", async ({ page }) => {
  await page.goto("/Lycium/utilities/profit-margin-calculator");
  await page.getByLabel("Revenue or selling price ($)", { exact: true }).fill("1e-300");
  await page.getByLabel("Cost ($)", { exact: true }).fill("1e307");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("outside the supported numeric range");
});

test("percentage calculator keeps valid forward and reverse results", async ({ page }) => {
  await page.goto("/Lycium/utilities/percentage-calculator");
  await page.getByLabel("Percentage of value rate (%)", { exact: true }).fill("100");
  await page.getByLabel("Base value", { exact: true }).fill("1e307");
  await expect(page.locator("output")).toHaveText("1e+307");
  await page.getByLabel("Part percentage (%)", { exact: true }).fill("100");
  await page.getByLabel("Part value", { exact: true }).fill("1e307");
  await expect(page.locator("output")).toHaveText("1e+307");
});

test("fraction arithmetic accepts pasted typographic fractions", async ({ page }) => {
  await page.goto("/Lycium/utilities/fraction-calculator");
  await page.getByLabel("First fraction").fill("−1½");
  await page.getByLabel("Second fraction").fill("¼");
  await expect(page.locator("output")).toHaveText("−1 1/4 = -1.25");
});

test("significant figures rounds negative ties at the intended place", async ({ page }) => {
  await page.goto("/Lycium/utilities/significant-figures");
  await page.getByLabel("Operation").selectOption("+");
  await page.getByLabel("First value", { exact: true }).fill("-1.2e2");
  await page.getByLabel("Second value", { exact: true }).fill("-5");
  await expect(page.locator("output")).toHaveText("-130");
});
