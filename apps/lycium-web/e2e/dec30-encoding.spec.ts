import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("timestamp accepts explicit timezone offsets without calendar rollover and rejects nondecimal Unix inputs", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/dev-encoding");
  await page.getByRole("button", {name:"Timestamp",exact:true}).click();
  await page.getByLabel("Unix timestamp").fill("0x10");
  await expect(page.getByRole("button",{name:"Copy output"})).toBeDisabled();
  await page.getByLabel("Unix timestamp").fill("-1.25");
  await expect(page.getByLabel("Encoded output")).toHaveValue("1969-12-31T23:59:58.750Z");
  await page.getByRole("button",{name:"UTC to timestamp"}).click();
  await page.getByLabel("UTC ISO date").fill("1970-01-01T01:30:00+01:30");
  await expect(page.getByLabel("Encoded output")).toHaveValue("0");
  await page.getByLabel("UTC ISO date").fill("1969-12-31T23:59:59.875-00:01");
  await expect(page.getByLabel("Encoded output")).toHaveValue("59.875");
  await page.getByLabel("UTC ISO date").fill("2026-02-30T00:00:00+02:00");
  await expect(page.getByRole("button",{name:"Copy output"})).toBeDisabled();
});
