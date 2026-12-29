import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test.use({ timezoneId: "America/Los_Angeles", locale: "en-US" });

test("date-only application and follow-up dates preserve the calendar day", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "jobs.csv", mimeType: "text/csv", buffer: Buffer.from([
      "company,position,stage,appliedAt,followUpAt",
      "Sample Calendar,Engineer,Applied,2026-12-23,2026-12-28",
      "Sample Instant,Analyst,Applied,2026-12-23T02:00:00Z,2026-12-28T02:00:00Z",
    ].join("\n")),
  });
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  const calendar = crm.getByRole("row").filter({ hasText: "Engineer" });
  const instant = crm.getByRole("row").filter({ hasText: "Analyst" });
  await expect(calendar).toContainText("Dec 23, 2026");
  await expect(calendar).toContainText("Dec 28, 2026");
  await expect(instant).toContainText("Dec 22, 2026");
  await expect(instant).toContainText("Dec 27, 2026");
  await page.reload();
  await crm.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(calendar).toContainText("Dec 23, 2026");
  await expect(calendar).toContainText("Dec 28, 2026");
  await expect(instant).toContainText("Dec 22, 2026");
  await expect(instant).toContainText("Dec 27, 2026");
});
