import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Job CRM sorts by urgency or scheduled follow-up", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "synthetic-jobs.csv",
    mimeType: "text/csv",
    buffer: Buffer.from([
      "company,position,priority,followupat",
      "Sample A,Low role,low,",
      "Sample B,Urgent role,urgent,2026-12-28T10:00:00Z",
      "Sample C,Normal role,normal,",
      "Sample D,High role,high,2026-12-22T10:00:00Z",
    ].join("\n")),
  });
  await expect(crm.getByRole("status")).toContainText("4 imported; 0 skipped");
  await crm.getByRole("button", { name: "Applications", exact: true }).click();

  const table = crm.getByRole("table");
  const positions = table.locator("tbody td:nth-child(2) button");
  const priority = table.getByRole("columnheader", { name: "Priority", exact: true });
  const followUp = table.getByRole("columnheader", { name: "Follow-up", exact: true });

  await priority.getByRole("button").press("Enter");
  await expect(priority).toHaveAttribute("aria-sort", "descending");
  await expect(positions).toHaveText(["Urgent role", "High role", "Normal role", "Low role"]);
  await priority.getByRole("button").click();
  await expect(priority).toHaveAttribute("aria-sort", "ascending");
  await expect(positions).toHaveText(["Low role", "Normal role", "High role", "Urgent role"]);

  await followUp.getByRole("button").click();
  await expect(followUp).toHaveAttribute("aria-sort", "ascending");
  await expect(table.locator("[aria-sort]")).toHaveCount(1);
  await expect(positions).toHaveText([/^High role$/, /^Urgent role$/, /^(Low|Normal) role$/, /^(Low|Normal) role$/]);
  await followUp.getByRole("button").click();
  await expect(followUp).toHaveAttribute("aria-sort", "descending");
  await expect(positions).toHaveText([/^Urgent role$/, /^High role$/, /^(Low|Normal) role$/, /^(Low|Normal) role$/]);
});
