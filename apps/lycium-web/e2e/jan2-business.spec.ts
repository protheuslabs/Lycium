import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("ROI reports a loss without confusing it with a gain", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/roi-calculator");
  await page.getByLabel("Final value ($)").fill("750");
  await expect(page.locator(".utility-chem-result output")).toHaveText("-25.00% total ROI");
  await expect(page.locator(".utility-finance-detail")).toContainText("$250.00 loss");
  await expect(page.locator(".utility-finance-detail")).toContainText("-9.14% annualized");
});

test("fixed-rate inflation supports a half-year planning horizon", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/inflation-calculator");
  await page.getByLabel("Annual inflation rate (%)").fill("21");
  await page.getByLabel("Years", { exact: true }).fill("0.5");
  await expect(page.locator(".utility-chem-result output")).toHaveText("$110.00 future cost");
  await expect(page.locator(".utility-finance-detail")).toContainText("$90.91 purchasing power");
  await expect(page.getByRole("img", { name: /Price growth and purchasing power/ })).toBeVisible();
});

test("extra loan principal shortens repayment and exported schedule stops at payoff", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/loan-calculator");
  await page.getByLabel("Loan principal ($)").fill("1200");
  await page.getByLabel("Annual interest rate (%)").fill("0");
  await page.getByLabel("Term (months)").fill("12");
  await page.getByLabel("Extra principal each month ($)").fill("75");
  await expect(page.locator(".utility-finance-detail")).toContainText("Paid off in 7 months (5 months early)");
  await page.getByText("Amortization schedule (7 payments)", { exact: true }).click();
  const rows = page.getByRole("region", { name: "Loan amortization schedule" }).locator("tbody tr");
  await expect(rows).toHaveCount(7);
  await expect(rows.last()).toContainText("$150.00");
  await expect(rows.last().getByRole("cell").last()).toHaveText("$0.00");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download schedule (CSV)" }).click()]);
  const csv = (await readFile((await download.path())!, "utf8")).split(/\r?\n/);
  expect(csv).toHaveLength(8);
  expect(csv.at(-1)).toBe("7,150.00,150.00,0.00,0.00");
});

test("expense member rename preserves settlement and undo restores a deleted expense", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/expense-splitter");
  await expect(page.locator(".expense-total-card")).toContainText("$88.50");
  await page.getByText("Manage group members", { exact: true }).click();
  await page.getByRole("button", { name: "Rename Alex" }).click();
  await page.getByLabel("Correct member name").fill("Alice");
  await page.getByRole("button", { name: "Save name" }).click();
  const ledger = page.locator(".expense-ledger");
  const row = ledger.locator(".utility-list-row").filter({ hasText: "Groceries" });
  await expect(row).toContainText("paid by Alice");
  await expect(page.locator(".expense-total-card")).toContainText("$88.50");
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.locator(".expense-total-card")).toContainText("$34.50");
  await page.getByRole("button", { name: "Undo removal" }).click();
  await expect(ledger.locator(".utility-list-row").first()).toContainText("Groceries");
  await page.reload();
  await expect(row).toContainText("paid by Alice");
  await expect(page.locator(".expense-total-card")).toContainText("$88.50");
});

test("subscription audit restores valid rows alongside invalid storage and supports undo", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-subscription-budget-v1")) localStorage.setItem("lycium-subscription-budget-v1", JSON.stringify({ items: [
      { id: "one", name: "Annual membership", cost: 120, cadence: "yearly", keep: true }, null,
      { id: "bad", name: "Broken", cost: "5", cadence: "monthly", keep: true },
      { id: "two", name: "Monthly plan", cost: 8, cadence: "monthly", keep: true },
    ] }));
  });
  await openUtility(page, "/Lycium/utilities/subscription-budget");
  await expect(page.getByText("Some invalid saved subscriptions could not be restored.")).toBeVisible();
  const remaining = page.locator(".subscription-summary > div").filter({ hasText: "Remaining monthly cost after cuts" });
  await expect(remaining).toContainText("$18.00/mo");
  await page.getByRole("button", { name: "Remove Annual membership" }).click();
  await expect(remaining).toContainText("$8.00/mo");
  await page.getByRole("button", { name: "Undo removal" }).click();
  await expect(page.locator(".subscription-row").first()).toContainText("Annual membership");
  await page.reload();
  await expect(remaining).toContainText("$18.00/mo");
});

test("canvas clear action can restore all entered sections before a new canvas", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/business-model-canvas");
  const value = page.getByRole("textbox", { name: "Value Propositions", exact: true });
  const partners = page.getByRole("textbox", { name: "Key Partners", exact: true });
  await value.fill("Original idea");
  await partners.fill("Studio partner");
  await page.getByRole("button", { name: "Clear canvas" }).click();
  await expect(value).toHaveValue("");
  await expect(partners).toHaveValue("");
  await page.getByRole("button", { name: "Undo clear" }).click();
  await page.reload();
  await expect(value).toHaveValue("Original idea");
  await expect(partners).toHaveValue("Studio partner");
});

test("KPI can clear a numeric draft without overwriting the prior value", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/kpi-dashboard");
  const card = page.getByRole("article", { name: "Weekly Study Hours" });
  const current = card.getByLabel("Update current");
  await current.fill("");
  await expect(current).toHaveValue("");
  await expect(current).toHaveAttribute("aria-invalid", "true");
  await expect(card).toContainText("14 / 20 hrs");
  await current.fill("10.5");
  await expect(card).toContainText("10.5 / 20 hrs");
  await page.reload();
  await expect(card).toContainText("10.5 / 20 hrs");
});

test("invoice undo restores removed item at its original position and updates totals", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/invoice-studio");
  const first = page.getByRole("group", { name: "Line item 1" });
  await first.getByLabel("Description").fill("Consulting");
  await first.getByLabel("Rate").fill("20");
  await page.getByRole("button", { name: "Add line item" }).click();
  const second = page.getByRole("group", { name: "Line item 2" });
  await second.getByLabel("Description").fill("Editing");
  await second.getByLabel("Rate").fill("30");
  await page.getByRole("button", { name: "Remove line 1" }).click();
  await expect(first.getByLabel("Description")).toHaveValue("Editing");
  await page.getByRole("button", { name: "Undo line removal" }).click();
  await expect(first.getByLabel("Description")).toHaveValue("Consulting");
  await expect(second.getByLabel("Description")).toHaveValue("Editing");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.reload();
  await expect(first.getByLabel("Description")).toHaveValue("Consulting");
  await expect(second.getByLabel("Rate")).toHaveValue("30");
});
