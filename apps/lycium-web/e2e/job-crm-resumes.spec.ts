import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("keeps résumé versions local and exports only the selected résumé", async ({ page }) => {
  await page.goto("/Lycium/utilities/job-tracker");
  const documents = page.getByRole("button", { name: "Documents", exact: true });
  await documents.click();
  await page.getByLabel("Document name").fill("Other material");
  await page.getByLabel("Document reference URL").fill("https://example.com/portfolio");
  await page.getByRole("button", { name: "Add document" }).click();
  await expect(page.getByText("Other material", { exact: true })).toBeVisible();

  await page.getByLabel("Document type").selectOption("resume");
  await page.getByLabel("Document name").fill("Sales version");
  await page.getByLabel("Or paste résumé text").fill("Synthetic sales résumé");
  await page.getByRole("button", { name: "Add résumé" }).click();
  await expect(page.getByText("Sales version", { exact: true })).toBeVisible();
  await expect(page.getByText("Other material", { exact: true })).toHaveCount(0);

  await page.getByLabel("Document type").selectOption("resume");
  await page.getByLabel("Document name").fill("Engineering version");
  await page.getByLabel("Choose local document").setInputFiles({
    name: "engineering.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic engineering résumé"),
  });
  await page.getByRole("button", { name: "Add résumé" }).click();
  await expect(page.getByText("Engineering version", { exact: true })).toBeVisible();

  await page.reload();
  await documents.click();
  await page.getByRole("button", { name: "Résumés only" }).click();
  await expect(page.getByText("Sales version", { exact: true })).toBeVisible();
  await expect(page.getByText("Other material", { exact: true })).toHaveCount(0);
  const [file] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("button", { name: "Download Engineering version" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("engineering.txt");
  expect(await readFile((await file.path())!, "utf8")).toBe("Synthetic engineering résumé");
  expect(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth)).toBe(true);
});
