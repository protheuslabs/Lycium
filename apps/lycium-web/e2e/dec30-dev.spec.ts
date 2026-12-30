import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test.use({ timezoneId: "America/Denver" });

test("Cron schedule timezone changes the actual run hour and rejects nondecimal steps", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/cron-builder");
  const times = page.getByRole("region",{name:"Next scheduled runs"}).locator("time");
  const local = await times.first().getAttribute("datetime");
  expect(new Date(local!).getUTCHours()).toBeGreaterThan(9);
  await page.getByRole("button",{name:"Local", exact:true}).click();
  await expect(times.first()).toHaveAttribute("datetime", /T09:00:00\.000Z$/);
  await expect(page.getByText(/Schedule timezone: UTC/)).toBeVisible();
  await page.getByRole("textbox",{name:"Minute (0–59)"}).fill("*/1e1");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("step must");
  await expect(page.getByRole("button",{name:"Copy", exact:true})).toBeDisabled();
});

test("CSV converter refuses malformed quotes and overflowing JSON numbers", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/csv-json-converter");
  await page.getByLabel("CSV input").fill('name\nA"da');
  await expect(page.locator(".csv-json-converter").getByRole("alert")).toContainText("Unexpected quote");
  await expect(page.getByRole("button",{name:"Download JSON"})).toBeDisabled();
  await page.getByRole("button",{name:"Reverse direction"}).click();
  await page.getByLabel("JSON input").fill('[{"value":1e400}]');
  await expect(page.locator(".csv-json-converter").getByRole("alert")).toContainText("numeric range");
  await page.getByLabel("JSON input").fill('[{"value":3}]');
  await expect(page.getByLabel("CSV output")).toHaveValue("value\n3");
});

test("JSON Schema enforces unique items and rejects overflowing numeric values", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/json-schema");
  await page.getByRole("textbox",{name:"JSON Schema",exact:true}).fill('{"uniqueItems":true}');
  await page.getByRole("textbox",{name:"JSON Data",exact:true}).fill('[{"a":1,"b":2},{"b":2,"a":1}]');
  await expect(page.getByText("Array item duplicates an earlier item.")).toBeVisible();
  await page.getByRole("textbox",{name:"JSON Data",exact:true}).fill('[1e400]');
  await expect(page.getByText("JSON number exceeds the supported numeric range.")).toBeVisible();
  await page.getByRole("textbox",{name:"JSON Data",exact:true}).fill('[1,"1"]');
  await expect(page.getByText("Valid against supported schema keywords")).toBeVisible();
});

test("Responsive Preview accepts an explicit bare host port", async ({page}) => {
  await page.route("https://example.test:8443/demo", route => route.fulfill({body:"<p>Preview fixture</p>", contentType:"text/html"}));
  await openUtility(page,"/Lycium/utilities/responsive-preview");
  await page.getByRole("textbox",{name:"Preview URL"}).fill("example.test:8443/demo");
  await page.getByRole("button",{name:"Go",exact:true}).click();
  await expect(page.locator('iframe[title="Responsive preview"]')).toHaveAttribute("src","https://example.test:8443/demo");
});

test("Dice simulator requires an explicit modifier and accepts zero", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/dice-simulator");
  await page.getByLabel("Roll modifier").fill("");
  await expect(page.getByRole("button",{name:"Roll 2d20"})).toBeDisabled();
  await expect(page.getByText("Modifier must be a whole number")).toBeVisible();
  await page.getByLabel("Roll modifier").fill("0");
  await page.getByRole("button",{name:"Roll 2d20"}).click();
  await expect(page.getByLabel("Latest dice roll")).toBeVisible();
});
