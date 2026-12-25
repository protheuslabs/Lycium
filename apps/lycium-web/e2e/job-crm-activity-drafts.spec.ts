import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("activity logging and follow-up scheduling preserve separate drafts", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/job-tracker");
  const crm = page.getByRole("region", { name: "Job search CRM" });
  await crm.getByLabel("Import applications CSV").setInputFiles({
    name: "synthetic-activities.csv", mimeType: "text/csv",
    buffer: Buffer.from("company,position\nSample A,Engineer\nSample B,Analyst"),
  });
  await expect(crm.getByRole("status")).toContainText("2 imported; 0 skipped");
  await crm.getByRole("button", { name: "Activities", exact: true }).click();
  await crm.getByLabel("Activity title").fill("Screening completed");
  await crm.getByLabel("Activity details").fill("Synthetic screening notes");
  await crm.getByLabel("Activity application").selectOption({ label: "Sample A — Engineer" });
  await expect(crm.getByLabel("Follow-up title")).toHaveValue("");
  await crm.getByLabel("Follow-up title").fill("Send portfolio");
  await crm.getByLabel("Follow-up due at").fill("2027-01-05T10:30");
  await crm.getByLabel("Follow-up application").selectOption({ label: "Sample B — Analyst" });
  await expect(crm.getByLabel("Activity title")).toHaveValue("Screening completed");
  await expect(crm.getByLabel("Activity application").locator("option:checked")).toHaveText("Sample A — Engineer");
  await crm.getByRole("button", { name: "Log activity" }).click();
  await expect(crm.getByRole("status")).toContainText("Activity logged.");
  await expect(crm.getByLabel("Follow-up title")).toHaveValue("Send portfolio");
  await expect(crm.getByLabel("Follow-up due at")).toHaveValue("2027-01-05T10:30");
  await crm.getByRole("button", { name: "Overview", exact: true }).click();
  await crm.getByRole("button", { name: "Activities", exact: true }).click();
  await expect(crm.getByLabel("Follow-up title")).toHaveValue("Send portfolio");
  await crm.getByRole("button", { name: "Schedule follow-up" }).click();
  await expect(crm.getByRole("status")).toContainText("Follow-up scheduled.");
  await page.reload();
  await crm.getByRole("button", { name: "Activities", exact: true }).click();
  const timeline = crm.locator(".job-crm-timeline");
  await expect(timeline).toContainText("Screening completed");
  await expect(timeline).toContainText("Send portfolio");
  const [download] = await Promise.all([
    page.waitForEvent("download"), crm.getByRole("button", { name: "Backup", exact: true }).click(),
  ]);
  const { workspace } = JSON.parse(await readFile((await download.path())!, "utf8"));
  const a = workspace.applications.find((app: { position: string }) => app.position === "Engineer");
  const b = workspace.applications.find((app: { position: string }) => app.position === "Analyst");
  expect(workspace.activities.find((item: { title: string }) => item.title === "Screening completed").applicationId).toBe(a.id);
  expect(workspace.activities.find((item: { title: string }) => item.title === "Send portfolio").applicationId).toBe(b.id);
});

test.describe("local activity times", () => {
  test.use({ timezoneId: "America/Los_Angeles" });
  test("default log time and saved contact timestamps use local wall clock", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-23T18:15:00Z"));
    await openUtility(page, "/Lycium/utilities/job-tracker");
    const crm = page.getByRole("region", { name: "Job search CRM" });
    await crm.getByRole("button", { name: "Activities", exact: true }).click();
    await expect(crm.getByLabel("Activity occurred at")).toHaveValue("2026-12-23T10:15");
    await crm.getByLabel("Activity title").fill("Synthetic call");
    await crm.getByRole("button", { name: "Log activity" }).click();
    await expect(crm.getByRole("status")).toContainText("Activity logged.");
    await crm.getByRole("button", { name: "Contacts", exact: true }).click();
    await crm.getByLabel("New contact name").fill("Sample Contact");
    await crm.getByRole("button", { name: "Add contact" }).click();
    await expect(crm.getByRole("button", { name: "Edit Sample Contact" })).toBeVisible();
    await crm.getByRole("button", { name: "Edit Sample Contact" }).click();
    await crm.getByLabel("Last contact").fill("2026-12-23T10:30");
    await crm.getByLabel("Next follow-up").fill("2026-12-24T11:45");
    await crm.getByRole("button", { name: "Save contact" }).click();
    await crm.getByRole("button", { name: "Edit Sample Contact" }).click();
    await expect(crm.getByLabel("Last contact")).toHaveValue("2026-12-23T10:30");
    await expect(crm.getByLabel("Next follow-up")).toHaveValue("2026-12-24T11:45");
    const [download] = await Promise.all([
      page.waitForEvent("download"), crm.getByRole("button", { name: "Backup", exact: true }).click(),
    ]);
    const { workspace } = JSON.parse(await readFile((await download.path())!, "utf8"));
    expect(workspace.activities.find((item: { title: string }) => item.title === "Synthetic call").occurredAt).toBe("2026-12-23T18:15:00.000Z");
    expect(workspace.contacts[0].lastContactAt).toBe("2026-12-23T18:30:00.000Z");
    expect(workspace.contacts[0].nextFollowUpAt).toBe("2026-12-24T19:45:00.000Z");
  });
});
