import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Job Search CRM retains valid CSV jobs and shows a partial-import count", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  const file = {
    name: "jobs.csv", mimeType: "text/csv",
    buffer: Buffer.from("company,position,priority\nSample A,Prospecting,high\nSample B,Invalid Priority,asap\nSample C,Development,normal"),
  };
  await crm.getByLabel("Import applications CSV").setInputFiles(file);
  await expect(crm.getByRole("alert")).toContainText("2 imported; 1 skipped. Row 3");
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(crm.getByText("Prospecting", { exact: true })).toBeVisible();
  await expect(crm.getByText("Development", { exact: true })).toBeVisible();
  await expect(crm.getByText("Invalid Priority", { exact: true })).toHaveCount(0);
  await page.reload();
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(crm.getByText("Prospecting", { exact: true })).toBeVisible();
  await expect(crm.getByText("Development", { exact: true })).toBeVisible();
});
