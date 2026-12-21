import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Job CRM bulk stage changes cannot move applications hidden by a filter", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "synthetic-bulk-jobs.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("company,position,priority\nSample A,Hidden role,low\nSample B,Visible role,urgent"),
  });
  await expect(crm.getByRole("status")).toContainText("2 imported; 0 skipped");
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  const table = crm.getByRole("table");
  await table.getByRole("checkbox", { name: "Select all visible applications" }).check();
  await expect(crm.getByText("2 selected")).toBeVisible();

  await crm.getByLabel("Filter by priority").selectOption("urgent");
  await expect(table.getByRole("button", { name: "Hidden role" })).toHaveCount(0);
  await expect(crm.getByLabel("Move selected applications to stage")).toHaveCount(0);
  await table.getByRole("checkbox", { name: "Select Visible role at Sample B" }).check();
  await crm.getByLabel("Move selected applications to stage").selectOption("applied");
  await expect(crm.getByRole("status")).toContainText("Selected records updated.");
  await expect(crm.getByLabel("Move selected applications to stage")).toHaveCount(0);
  await crm.getByLabel("Filter by priority").selectOption("all");
  await expect(table.getByLabel("Stage for Hidden role at Sample A")).toHaveValue("interested");
  await expect(table.getByLabel("Stage for Visible role at Sample B")).toHaveValue("applied");
});
