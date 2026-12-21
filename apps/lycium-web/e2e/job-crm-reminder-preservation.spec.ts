import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("saving application notes keeps both scheduled follow-ups after reload", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "jobs.csv", mimeType: "text/csv",
    buffer: Buffer.from("company,position,stage,followUpAt,nextAction\nExample,Analyst,Applied,2027-01-05,First reminder"),
  });
  await expect(crm.getByRole("status")).toContainText("1 imported; 0 skipped.");
  await crm.getByRole("button", { name: "Activities", exact: true }).click();
  await crm.getByLabel("Follow-up title").fill("Second reminder");
  await crm.getByLabel("Follow-up due at").fill("2027-01-06T12:30");
  await crm.getByLabel("Follow-up application").selectOption({ label: "Example — Analyst" });
  await crm.getByRole("button", { name: "Schedule follow-up", exact: true }).click();
  await expect(crm.getByRole("status")).toContainText("Follow-up scheduled.");
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  await crm.getByRole("button", { name: "Analyst", exact: true }).click();
  const edit = crm.getByRole("dialog", { name: "Edit application" });
  await edit.getByLabel("Notes").fill("Saved without changing the reminder date.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toHaveCount(0);
  await page.reload();
  await crm.getByRole("button", { name: "Activities", exact: true }).click();
  const timeline = crm.locator(".job-crm-timeline-row");
  for (const title of ["First reminder", "Second reminder"]) {
    await expect(timeline.filter({ hasText: title }).getByRole("button", { name: "Complete" })).toBeVisible();
  }
});
