import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("event export preserves Unicode and has a usable fallback", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/event-planner");
  for (const [name, filename] of [["東京 / café", "東京-café.md"], ["!!!", "event-plan.md"]]) {
    await page.getByLabel("Event name").fill(name);
    const downloading = page.waitForEvent("download");
    await page.getByRole("button",{name:"Export event plan"}).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe(filename);
    expect(await readFile((await file.path())!, "utf8")).toContain("# " + name);
  }
});

test("event task and guest undo preserve position and status", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/event-planner");
  await page.getByRole("checkbox",{name:"Book room or venue"}).check();
  await page.getByRole("button",{name:"Remove task Book room or venue"}).click();
  await page.getByRole("button",{name:"Undo removal of Book room or venue"}).click();
  await expect(page.getByRole("checkbox",{name:"Book room or venue"})).toBeChecked();
  await page.getByLabel("Sam RSVP status").selectOption("Maybe");
  await page.getByRole("button",{name:"Remove guest Sam"}).click();
  await page.getByRole("button",{name:"Undo removal of Sam"}).click();
  await expect(page.getByLabel("Sam RSVP status")).toHaveValue("Maybe");
  await page.reload();
  await expect(page.getByLabel("Sam RSVP status")).toHaveValue("Maybe");
});

test("family multi-remove undo restores original list order", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/family-organizer");
  const rows=page.locator(".family-organizer .utility-list-row");
  await rows.filter({hasText:"Soccer practice"}).getByRole("button",{name:"Remove"}).click();
  await rows.filter({hasText:"Grocery run"}).getByRole("button",{name:"Remove"}).click();
  await page.getByPlaceholder("Event, chore, or item...").fill("New item");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Undo removed items (2)"}).click();
  // With all old rows removed, saved positions remain distinct and recover their original relative order.
  await expect(rows.filter({hasText:"Grocery run"})).toHaveCount(1);
  await expect(rows.filter({hasText:"Soccer practice"})).toHaveCount(1);
  const text = await rows.allTextContents();
  expect(text.findIndex(x=>x.includes("Grocery run"))).toBeLessThan(text.findIndex(x=>x.includes("Soccer practice")));
  await expect(rows.filter({hasText:"New item"})).toHaveCount(1);
});

test("gift export uses exact recipient and purchase filters", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/gift-planner");
  for (const [recipient, idea] of [["Alex","Book"], ["Alex","Bag"], ["Sam","Game"]]) {
    await page.getByLabel("Recipient",{exact:true}).fill(recipient);
    await page.getByLabel("Gift idea",{exact:true}).fill(idea);
    await page.getByRole("button",{name:"Add",exact:true}).click();
  }
  await page.getByRole("button",{name:"Mark Book purchased"}).click();
  await page.getByLabel("Gift recipient filter").selectOption("Alex");
  await page.getByLabel("Gift status filter").selectOption("To buy");
  const downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export matching gifts"}).click();
  const file=await downloading;
  expect(file.suggestedFilename()).toBe("lycium-gift-plan-filtered.csv");
  const csv=await readFile((await file.path())!,"utf8");
  expect(csv).toContain('"Alex","Bag","25.00","No"');
  expect(csv).not.toContain('"Book"');
  expect(csv).not.toContain('"Sam"');
});

test("packing individual undo preserves packed state and order", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/packing-list");
  await page.getByRole("button",{name:"Add Weekend Trip items"}).click();
  await page.getByRole("button",{name:"Mark Toiletries packed"}).click();
  await page.getByRole("button",{name:"Remove Toiletries"}).click();
  await page.getByRole("button",{name:"Undo removal of Toiletries"}).click();
  await expect(page.locator(".packing-item > span")).toHaveText(["Clothes (3 days)","Toiletries","Phone charger","Shoes","ID / Wallet"]);
  await expect(page.getByRole("button",{name:"Mark Toiletries not packed"})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("button",{name:"Mark Toiletries not packed"})).toHaveAttribute("aria-pressed","true");
});

test("inventory new item never inherits previous warranty", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/personal-inventory");
  await page.getByLabel("Item name",{exact:true}).fill("Camera");
  await page.getByLabel("Estimated value").fill("30");
  await page.getByLabel("Warranty expiration").fill("2001-01-01");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await expect(page.getByLabel("Warranty expiration")).toHaveValue("");
  await page.getByLabel("Item name",{exact:true}).fill("Cable");
  await page.getByLabel("Estimated value").fill("5");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByLabel("Warranty status filter").selectOption("No warranty");
  await expect(page.locator(".inventory-ledger .utility-list-row")).toHaveCount(1);
  await expect(page.locator(".inventory-ledger .utility-list-row")).toContainText("Cable");
});

test("relationship check-in can be undone without changing notes", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/relationship-manager");
  await page.getByLabel("Contact name").fill("Test Contact");
  await page.getByLabel("Contact notes").fill("Coffee");
  await page.getByLabel("Last check-in date").fill("2001-01-01");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  const card=page.locator(".relationship-card").filter({hasText:"Test Contact"});
  await card.getByRole("button",{name:"Checked In Today"}).click();
  await expect(card).not.toContainText("2001-01-01");
  await page.getByRole("button",{name:"Undo last check-in"}).click();
  await expect(card).toContainText("2001-01-01");
  await expect(card).toContainText("Coffee");
  await page.reload();
  await expect(card).toContainText("2001-01-01");
});

test("checklist reset undo preserves later manual changes", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/checklist-builder");
  await page.getByRole("button",{name:"Add template: Exam Prep"}).click();
  await page.getByRole("button",{name:"Toggle Review syllabus topics"}).click();
  await page.getByRole("button",{name:"Uncheck all"}).click();
  await page.getByRole("button",{name:"Toggle Complete practice exam"}).click();
  await page.getByRole("button",{name:"Undo uncheck all"}).click();
  await expect(page.getByRole("button",{name:"Toggle Review syllabus topics"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("button",{name:"Toggle Complete practice exam"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByText("2 of 4 complete")).toBeVisible();
});
