import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("timestamp conversion works both ways including fractional and pre-epoch timestamps", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/dev-encoding");
  await page.getByRole("button", {name:"Timestamp",exact:true}).click();
  await page.getByLabel("Unix timestamp").fill("-0.125");
  await expect(page.getByLabel("Encoded output")).toHaveValue("1969-12-31T23:59:59.875Z");
  await page.getByRole("button",{name:"UTC to timestamp"}).click();
  await page.getByLabel("UTC ISO date").fill("1969-12-31T23:59:59.875Z");
  await expect(page.getByLabel("Encoded output")).toHaveValue("-0.125");
  await page.getByRole("combobox",{name:"Unit",exact:true}).selectOption("milliseconds");
  await expect(page.getByLabel("Encoded output")).toHaveValue("-125");
  await page.getByLabel("UTC ISO date").fill("2026-02-30T00:00:00Z");
  await expect(page.locator(".utility-page-workspace").getByRole("alert")).toContainText("valid UTC ISO date");
  await expect(page.getByRole("button",{name:"Copy output"})).toBeDisabled();
});
test("encoding output can become input and reverse direction without manual copying", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/dev-encoding");
  await page.getByRole("button", {name:"Base64",exact:true}).click();
  await page.getByRole("textbox",{name:"Input",exact:true}).fill("hello 🌍");
  await expect(page.getByLabel("Encoded output")).toHaveValue("aGVsbG8g8J+MjQ==");
  await page.getByRole("button",{name:"Use output as input & reverse direction"}).click();
  await expect(page.getByRole("button",{name:"Decode",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByLabel("Encoded output")).toHaveValue("hello 🌍");
  await page.getByRole("button",{name:"Use output as input & reverse direction"}).click();
  await expect(page.getByLabel("Encoded output")).toHaveValue("aGVsbG8g8J+MjQ==");
});
