import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Job CRM surfaces the next actions and opens the right application", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T18:00:00Z"));
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  const panel = crm.getByRole("region", { name: "Next actions" });
  await expect(panel.getByText("No next actions yet")).toBeVisible();
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "jobs.csv", mimeType: "text/csv",
    buffer: Buffer.from([
      "company,position,stage,closingAt,priority,nextAction",
      "Sample A,Engineer,Interested,2026-12-18,normal,Prepare tailored application",
      "Sample B,BDR,Interested,,urgent,Read posting",
      "Sample C,Analyst,Rejected,,urgent,Do not show closed task",
      "Sample D,Engineer,Interested,2026-12-17,urgent,Do not show expired task",
    ].join("\n")),
  });
  await expect(panel.getByRole("listitem")).toHaveCount(2);
  await expect(panel.getByRole("listitem").first()).toContainText("Closes today");
  await expect(panel.getByRole("listitem").nth(1)).toContainText("Read posting");
  await panel.getByRole("button", { name: /Prepare tailored application/ }).click();
  const dialog = crm.getByRole("dialog", { name: "Edit application" });
  await expect(dialog.getByLabel("Next action")).toHaveValue("Prepare tailored application");
  await expect(dialog.getByPlaceholder("Job title")).toHaveValue("Engineer");
});
