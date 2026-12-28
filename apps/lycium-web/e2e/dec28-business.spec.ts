import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("KPI details can be corrected without losing values and tiny gaps remain nonzero", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/kpi-dashboard");
  const card = page.getByRole("article", { name: "Weekly Study Hours" });
  await card.getByRole("button", { name: "Edit metric details" }).click();
  await card.getByLabel("Edit metric name").fill("Research time");
  await card.getByLabel("Edit metric unit").fill("min");
  await card.getByRole("button", { name: "Save metric details" }).click();
  const updated = page.getByRole("article", { name: "Research time" });
  await expect(updated).toContainText("14 / 20 min");
  await updated.getByLabel("Update current").fill("0.0001");
  await updated.getByLabel("Update target").fill("0.0002");
  await expect(updated).toContainText("1.000e-4 min remaining");
  await page.reload();
  await expect(updated).toContainText("0.0001 / 0.0002 min");
});

test("canvas empty export round-trips, malformed import leaves edits intact, valid import can be undone", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/business-model-canvas");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export JSON" }).click()]);
  const blank = await readFile((await file.path())!);
  expect(Object.keys(JSON.parse(blank.toString()))).toHaveLength(9);
  const value = page.getByRole("textbox", { name: "Value Propositions", exact: true });
  const input = page.locator('input[type="file"]');
  await value.fill("Current value");
  await input.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from('{"value":123,"partners":"P"}') });
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("Canvas sections must contain text");
  await expect(value).toHaveValue("Current value");
  await input.setInputFiles({ name: "empty.json", mimeType: "application/json", buffer: blank });
  await expect(value).toHaveValue("");
  await page.getByRole("button", { name: "Undo import" }).click();
  await page.reload();
  await expect(value).toHaveValue("Current value");
});

test("expense removal clears only its edit and new expense still saves", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/expense-splitter");
  const row = page.locator(".utility-list-row").filter({ hasText: "Groceries" });
  await row.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save expense" })).toBeVisible();
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add expense", exact: true })).toBeVisible();
  await page.getByLabel("Expense description").fill("Taxi");
  await page.getByLabel("Expense amount").fill("20");
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(page.locator(".expense-ledger")).toContainText("Taxi");
  await page.reload();
  await expect(page.locator(".expense-ledger")).toContainText("Taxi");
});

test("invoice duplicates a line with independent identity and avoids assigning an already used number", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/invoice-studio");
  await page.getByLabel("Invoice number").fill(" INV-0001 ");
  await page.getByText("Clients, templates and payment status").click();
  await page.getByLabel("Payment status").selectOption("Paid");
  await page.getByLabel("Invoice number").fill("INV-0001");
  await expect(page.getByLabel("Payment status")).toHaveValue("Paid");
  await page.getByRole("button", { name: "Assign next number" }).click();
  await expect(page.getByLabel("Invoice number")).toHaveValue("INV-0002");
  await page.getByRole("group", { name: "Line item 1" }).getByLabel("Description").fill("Editing");
  await page.getByRole("group", { name: "Line item 1" }).getByLabel("Rate").fill("30");
  await page.getByRole("button", { name: "Duplicate line 1" }).click();
  const second = page.getByRole("group", { name: "Line item 2" });
  await expect(second.getByLabel("Description")).toHaveValue("Editing");
  await second.getByLabel("Rate").fill("25");
  await expect(page.getByRole("group", { name: "Line item 1" }).getByLabel("Rate")).toHaveValue("30");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.reload();
  await expect(second.getByLabel("Rate")).toHaveValue("25");
});

test("exam deletion is reversible without changing saved event date", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/exam-countdown");
  const date = await page.evaluate(() => { const d = new Date(Date.now() + 48 * 3600000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16); });
  await page.getByLabel("Exam name", {exact:true}).fill("Calculus final");
  await page.getByLabel("Exam date and time", {exact:true}).fill(date);
  await page.getByRole("button", { name: "Add exam" }).click();
  await page.getByRole("button", { name: "Delete Calculus final" }).click();
  await expect(page.getByRole("heading", {name:"Calculus final"})).toHaveCount(0);
  await page.getByRole("button", { name: "Undo delete" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Edit Calculus final" }).click();
  await expect(page.getByLabel("Edit exam date and time")).toHaveValue(date);
});

test("expense with unknown payer cannot silently disappear and can be repaired", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-expense-splitter-v1")) localStorage.setItem("lycium-expense-splitter-v1", JSON.stringify({
      participants:[{id:"a",name:"A"},{id:"b",name:"B"}],
      expenses:[{id:"x", title:"Imported expense",payerId:"missing",amount:10,taxTipPercent:0,splitAmongIds:["a","b"]}]
    }));
  });
  await openUtility(page, "/Lycium/utilities/expense-splitter");
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("unknown payer");
  await expect(page.getByText("Total group spending")).toHaveCount(0);
  await page.locator(".utility-list-row").filter({hasText:"Imported expense"}).getByRole("button", {name:"Edit",exact:true}).click();
  await page.getByLabel("Paid by").selectOption("a");
  await page.getByRole("button", {name:"Save expense"}).click();
  await expect(page.locator(".expense-total-card")).toContainText("$10.00");
});
