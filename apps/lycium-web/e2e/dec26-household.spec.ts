import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("family category and completion filters combine, and removed records can be restored", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/family-organizer");
  const shopping = page.locator(".utility-list-row").filter({hasText:"Grocery run"});
  await shopping.getByRole("checkbox").check();
  await page.getByLabel("Filter family category").selectOption("Shopping");
  await expect(page.getByText("Soccer practice 4 PM")).toHaveCount(0);
  await page.getByLabel("Filter family status").selectOption("Pending");
  await expect(page.getByText("No matching family items.")).toBeVisible();
  await page.getByLabel("Filter family status").selectOption("Complete");
  await shopping.getByRole("button", {name:"Remove"}).click();
  await expect(shopping).toHaveCount(0);
  await page.getByRole("button", {name:"Undo removed items (1)"}).click();
  await expect(shopping.getByRole("checkbox")).toBeChecked();
  await page.reload();
  await expect(shopping.getByRole("checkbox")).toBeChecked();
});

test("gift recipient budget summaries stay independent of purchase-status filters", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/gift-planner");
  for (const [recipient, idea, budget] of [["Alex","Book","25"], ["Alex","Bag","15"], ["Sam","Game","10"]]) {
    await page.getByLabel("Recipient", {exact:true}).fill(recipient);
    await page.getByLabel("Gift idea", {exact:true}).fill(idea);
    await page.getByLabel("Budget", {exact:true}).fill(budget);
    await page.locator(".utility-subgrid").first().getByRole("button",{name:"Add"}).click();
  }
  await page.getByRole("button", {name:"Mark Book purchased"}).click();
  await page.getByLabel("Gift recipient filter").selectOption("Alex");
  await page.getByLabel("Gift status filter").selectOption("To buy");
  await expect(page.locator(".gift-row")).toHaveCount(1);
  await expect(page.locator(".gift-row")).toContainText("Bag");
  await expect(page.locator(".gift-budget-summary")).toContainText("$40.00");
  await expect(page.locator(".gift-budget-summary")).toContainText("$25.00");
  await page.getByLabel("Gift status filter").selectOption("Purchased");
  await expect(page.locator(".gift-row")).toContainText("Book");
  await page.getByLabel("Gift recipient filter").selectOption("");
  await expect(page.locator(".gift-budget-summary")).toContainText("$50.00");
});

test("packing filters and unpack undo preserve later packing edits", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/packing-list");
  await page.getByRole("button", {name:"Add Weekend Trip items"}).click();
  await page.getByRole("button", {name:"Mark Shoes packed"}).click();
  await page.getByLabel("Packing status filter").selectOption("Packed");
  await expect(page.locator(".packing-item")).toHaveCount(1);
  await page.getByRole("button", {name:"Unpack all"}).click();
  await expect(page.getByText("No matching packing items.")).toBeVisible();
  await page.getByLabel("Packing status filter").selectOption("Unpacked");
  await page.getByRole("button", {name:"Mark Toiletries packed"}).click();
  await page.getByRole("button", {name:"Undo unpack all"}).click();
  await page.getByLabel("Packing status filter").selectOption("Packed");
  await expect(page.locator(".packing-item")).toHaveCount(2);
  await expect(page.getByRole("progressbar", {name:"Packing progress"})).toHaveAttribute("aria-valuenow","2");
});

test("grocery edits preserve gathered state and repeated clear undo recovers all groceries", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/meal-planner");
  for (const value of ["Milk","Bread"]) {
    await page.getByLabel("Grocery item", {exact:true}).fill(value);
    await page.locator(".meal-grocery-form").getByRole("button",{name:"Add"}).click();
  }
  await page.getByRole("button",{name:"Mark Milk gathered"}).click();
  await page.getByRole("button",{name:"Edit Milk"}).click();
  await page.getByLabel("Grocery name").fill("Oat milk");
  await page.getByRole("button",{name:"Save grocery"}).click();
  await expect(page.getByRole("button",{name:"Mark Oat milk not gathered"})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Clear gathered"}).click();
  await page.getByRole("button",{name:"Mark Bread gathered"}).click();
  await page.getByRole("button",{name:"Clear gathered"}).click();
  await page.getByRole("button",{name:"Undo clearing groceries"}).click();
  await expect(page.locator(".meal-grocery-row")).toHaveCount(2);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow","2");
  await page.reload();
  await expect(page.getByRole("button",{name:"Mark Oat milk not gathered"})).toHaveAttribute("aria-pressed","true");
});

test("inventory retains decimal values, rejects blank values and filters warranty dates", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/personal-inventory");
  await page.getByLabel("Item name", {exact:true}).fill("Camera");
  await page.getByLabel("Estimated value").fill("");
  await page.getByRole("button",{name:"Add"}).click();
  await expect(page.getByText("Enter an item name and a valid non-negative value", {exact:false})).toBeVisible();
  await page.getByLabel("Estimated value").fill("199.95");
  await page.getByLabel("Warranty expiration").fill("2001-01-01");
  await page.getByRole("button",{name:"Add"}).click();
  await expect(page.locator(".inventory-summary")).toContainText("$199.95");
  await page.getByLabel("Item name", {exact:true}).fill("Cable");
  await page.getByLabel("Estimated value").fill("0");
  await page.getByLabel("Warranty expiration").fill("");
  await page.getByRole("button",{name:"Add"}).click();
  await page.getByLabel("Warranty status filter").selectOption("Expired");
  await expect(page.locator(".inventory-ledger .utility-list-row")).toHaveCount(1);
  await expect(page.locator(".inventory-ledger .utility-list-row")).toContainText("Camera");
  await page.getByLabel("Warranty status filter").selectOption("No warranty");
  await expect(page.locator(".inventory-ledger .utility-list-row")).toContainText("Cable");
  await page.reload();
  await expect(page.locator(".inventory-summary")).toContainText("$199.95");
});
