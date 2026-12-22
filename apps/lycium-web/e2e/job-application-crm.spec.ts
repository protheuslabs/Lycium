import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("Job Search CRM connects applications, relationships, follow-ups, documents, and portable backups", async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/utilities/job-tracker");
  await expect(page.locator(".job-crm").getByRole("heading", { name: "Job Search CRM" })).toBeVisible();
  await expect(page.getByText("Loading your local job-search workspace…")).toHaveCount(0);
  expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`job-crm-${testInfo.project.name}.png`), fullPage: false });

  const createApplication = async (company: string, position: string, stage?: string) => {
    await page.getByRole("button", { name: "Add application" }).click();
    const dialog = page.getByRole("dialog", { name: "Add application" });
    await dialog.getByPlaceholder("Company name").fill(company);
    await dialog.getByPlaceholder("Job title").fill(position);
    if (stage) await dialog.getByLabel("Stage").selectOption({ label: stage });
    await dialog.getByLabel("Application source").fill("Referral");
    await dialog.getByLabel("Priority").selectOption("high");
    await dialog.getByRole("button", { name: "Create application" }).click();
    await expect(dialog).toHaveCount(0);
  };

  await createApplication("Northstar Labs", "Data Analyst", "Applied");
  await createApplication("Northstar Labs", "Research Associate");
  await page.getByRole("button", { name: "Companies", exact: true }).click();
  await expect(page.locator(".job-crm-directory-card")).toHaveCount(1);
  await expect(page.getByText("2 open positions · 0 contacts")).toBeVisible();

  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  await page.getByLabel("New contact name").fill("Morgan Recruiter");
  await page.getByLabel("Contact company").selectOption({ label: "Northstar Labs" });
  await page.getByLabel("Contact position").fill("Technical Recruiter");
  await page.getByLabel("Contact email").fill("morgan@example.com");
  await page.getByLabel("Contact LinkedIn URL").fill("https://linkedin.com/in/morgan-recruiter");
  await page.getByLabel("Contact notes").fill("Met at the engineering career fair.");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("heading", { name: "Morgan Recruiter" })).toBeVisible();

  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await page.getByRole("button", { name: "Data Analyst", exact: true }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit application" });
  await editDialog.locator(".job-crm-contact-checkboxes input").check();
  await editDialog.getByLabel("Stage").selectOption({ label: "Interviewing" });
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(editDialog).toHaveCount(0);
  await page.getByRole("button", { name: "Data Analyst", exact: true }).click();
  await expect(page.locator(".job-crm-record-history ol li")).toHaveCount(2);
  await expect(page.locator(".job-crm-record-history ol")).toContainText("Interviewing");
  await page.getByRole("button", { name: "Close application form" }).click();

  await page.getByRole("button", { name: "Activities", exact: true }).click();
  await page.getByLabel("Activity title").fill("Recruiter replied");
  await page.getByLabel("Activity type").selectOption("email-received");
  await page.getByLabel("Activity application").selectOption({ label: "Northstar Labs — Data Analyst" });
  await page.getByLabel("Activity contact").selectOption({ label: "Morgan Recruiter" });
  await page.getByLabel("Activity details").fill("Screening call scheduled.");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Recruiter replied", { exact: true })).toBeVisible();

  const dueAt = await page.evaluate(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  });
  await page.getByLabel("Follow-up title").fill("Send interview availability");
  await page.getByLabel("Follow-up due at").fill(dueAt);
  await page.getByLabel("Follow-up application").selectOption({ label: "Northstar Labs — Data Analyst" });
  await page.getByLabel("Follow-up contact").selectOption({ label: "Morgan Recruiter" });
  await page.getByRole("button", { name: "Schedule follow-up" }).click();
  await expect(page.getByText("Send interview availability", { exact: true })).toBeVisible();
  const followupRow = page.locator(".job-crm-timeline-row").filter({ hasText: "Send interview availability" });
  await followupRow.getByRole("button", { name: "Complete" }).click();
  await expect(followupRow.getByRole("button", { name: "Complete" })).toHaveCount(0);

  await page.getByRole("button", { name: "Companies", exact: true }).click();
  const company = page.locator(".job-crm-directory-card").filter({ hasText: "Northstar Labs" });
  await expect(company).toContainText("1 contact");
  await company.getByText(/Recent communication/).click();
  await expect(company).toContainText("Recruiter replied");

  await page.getByRole("button", { name: "Documents", exact: true }).click();
  await page.getByLabel("Document name").fill("Resume — Analyst");
  await page.getByLabel("Choose local document").setInputFiles({
    name: "resume.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Local resume attachment for the Northstar application."),
  });
  await page.getByLabel("Document application").selectOption({ label: "Northstar Labs — Data Analyst" });
  await page.getByRole("button", { name: "Add document" }).click();
  await expect(page.getByText("Resume — Analyst", { exact: true })).toBeVisible();
  const [documentDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Resume — Analyst" }).click(),
  ]);
  expect(documentDownload.suggestedFilename()).toBe("Resume — Analyst.txt");
  const documentPath = await documentDownload.path();
  expect(documentPath).toBeTruthy();
  expect(await readFile(documentPath!, "utf8")).toContain("Local resume attachment");

  await page.locator('input[aria-label="Import applications CSV"]').setInputFiles({
    name: "new-application.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Company,Position,Status,Location,Work arrangement,Priority,Application source,Next action\r\n\"Harbor, Inc.\",Product Analyst,Researching,Remote,remote,normal,Company site,Review the posting"),
  });
  await expect(page.getByRole("status")).toContainText("1 imported; 0 skipped.");
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.getByRole("button", { name: "Product Analyst", exact: true })).toBeVisible();

  const [csvDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".job-crm-table-wrap").getByRole("button", { name: "CSV" }).click(),
  ]);
  const csvPath = await csvDownload.path();
  const csvText = await readFile(csvPath!, "utf8");
  expect(csvText).toContain("compensationMin");
  expect(csvText).toContain("\"Harbor, Inc.\"");
  expect(csvText).toContain("Review the posting");

  const [backupDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Backup", exact: true }).click(),
  ]);
  const backupPath = await backupDownload.path();
  const backup = JSON.parse(await readFile(backupPath!, "utf8")) as { workspace: { applications: unknown[]; documents: unknown[] }; attachments: { base64: string }[] };
  expect(backup.workspace.applications).toHaveLength(3);
  expect(backup.workspace.documents).toHaveLength(1);
  expect(backup.attachments[0]?.base64).toBeTruthy();

  await createApplication("Temporary Company", "Temporary Role");
  expect(backupDownload.suggestedFilename()).toMatch(/^lycium-job-crm-backup-r\d+-.*\.json$/);
  await page.getByLabel("Review CRM JSON backup").setInputFiles(backupPath!);
  const review = page.getByRole("region", { name: "Backup comparison" });
  await expect(review.getByText("Device: Temporary Company · Temporary Role · Interested")).toBeVisible();
  await expect(review.getByText("Nothing has been imported.", { exact: false })).toBeVisible();
  expect(await review.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
  await review.screenshot({ path: testInfo.outputPath(`job-crm-backup-review-${testInfo.project.name}.png`) });
  await review.getByRole("button", { name: "Keep this device" }).click();
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.getByRole("button", { name: "Temporary Role", exact: true })).toBeVisible();
  await page.getByLabel("Review CRM JSON backup").setInputFiles(backupPath!);
  page.once("dialog", dialog => dialog.accept());
  await review.getByRole("button", { name: "Replace with backup…" }).click();
  await expect(page.getByRole("status")).toContainText("Backup restored.");
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.getByRole("button", { name: "Temporary Role", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Product Analyst", exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.getByRole("button", { name: "Data Analyst", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Product Analyst", exact: true })).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Job Search CRM keeps its workspace inside the viewport on mobile and desktop", async ({ page }, testInfo) => {
  await page.goto("/Lycium/utilities/job-tracker");
  await expect(page.locator(".job-crm").getByRole("heading", { name: "Job Search CRM" })).toBeVisible();
  const overflow = await page.evaluate(() => ({
    body: document.body.scrollWidth,
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(overflow.body).toBeLessThanOrEqual(overflow.viewport);
  expect(overflow.document).toBeLessThanOrEqual(overflow.viewport);
  await page.getByRole("button", { name: "Pipeline", exact: true }).click();
  expect(await page.locator("body").evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`job-crm-pipeline-${testInfo.project.name}.png`), fullPage: false });
});

test("Job Search CRM migrates the existing local tracker without changing its record identifier", async ({ page }) => {
  await page.goto("/Lycium/catalog");
  await page.evaluate(async () => {
    localStorage.setItem("lycium-job-tracker-v1", JSON.stringify([
      { id: "legacy-application-1", company: "Legacy Employer", role: "Researcher", stage: "Interview", followUp: "2026-12-20" },
    ]));
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("lycium-job-application-crm");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Could not clear the isolated CRM test database."));
    });
  });
  await page.goto("/Lycium/utilities/job-tracker");
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await expect(page.getByRole("button", { name: "Researcher", exact: true })).toBeVisible();
  await expect(page.getByLabel("Stage for Researcher at Legacy Employer")).toHaveValue("interviewing");
  const migrated = await page.evaluate(async () => ({
    oldKey: localStorage.getItem("lycium-job-tracker-v1"),
    databaseExists: (await indexedDB.databases()).some(database => database.name === "lycium-job-application-crm"),
  }));
  expect(migrated.oldKey).toBeNull();
  expect(migrated.databaseExists).toBe(true);
});
