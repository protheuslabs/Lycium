import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("snippet edit preserves shortcut identity and exact indentation", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/text-expander");
  await page.getByRole("button", {name:"Edit Polite Professor Email"}).click();
  await page.getByLabel("Snippet title").fill("Updated email");
  await page.getByLabel("Snippet body").fill("  Indented\nSecond line\n");
  await page.getByRole("button", {name:"Update Snippet"}).click();
  await expect(page.locator(".text-expander-card")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".text-expander-card")).toContainText("Updated email");
  await expect(page.locator(".text-expander-card code")).toHaveText(";email");
  expect(await page.locator(".text-expander-card p").textContent()).toBe("  Indented\nSecond line\n");
  await expect.poll(() => page.locator(".text-expander").evaluate(e=>e.scrollWidth <= e.clientWidth + 1)).toBe(true);
});

test("snippet backup import adds valid collision-safe content and rejects malformed libraries", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/text-expander");
  const input = page.getByLabel("Import snippet JSON");
  await input.setInputFiles({name:"library.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify([{ shortcut:";email",title:"New email",body:"Second\nline"}]))});
  await expect(page.locator(".text-expander-card")).toHaveCount(2);
  await expect(page.locator(".text-expander-card").filter({hasText:"New email"}).locator("code")).toHaveText(";email2");
  await input.setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from('[{"title":"bad"}]')});
  await expect(page.locator(".text-expander [role=status]")).toContainText("Every snippet");
  await page.reload();
  await expect(page.locator(".text-expander-card")).toHaveCount(2);
});

test("declutter completion filters and scoped cumulative undo safeguard hidden items", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/digital-declutter");
  const cards = page.locator(".declutter-task");
  await cards.nth(0).getByRole("checkbox").check();
  await cards.nth(1).getByRole("checkbox").check();
  await page.getByRole("button",{name:"Completed",exact:true}).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button",{name:"Email Inbox",exact:true}).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole("button",{name:"Remove visible completed"}).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole("button",{name:"Downloads Folder",exact:true}).click();
  await page.getByRole("button",{name:"Remove visible completed"}).click();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button",{name:"Undo removal"}).click();
  await page.getByRole("button",{name:"All areas",exact:true}).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button",{name:"To do",exact:true}).click();
  await expect(cards).toHaveCount(3);
});
