import { expect, test } from "@playwright/test";

test("Spreadsheet Studio shows formula errors, resolves workbook cycles, and restores edits", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "light");
    if (!sessionStorage.getItem("spreadsheet-studio-test-initialized")) {
      localStorage.removeItem("lycium_spreadsheet_studio_v1");
      sessionStorage.setItem("spreadsheet-studio-test-initialized", "true");
    }
  });
  await page.goto("/Lycium/utilities/spreadsheet-studio", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const stored = localStorage.getItem("lycium_spreadsheet_studio_v1");
    return Boolean(stored && JSON.parse(stored).sheets?.[0]?.data?.B4 === "=SUM(B2:B3)");
  });

  await page.getByRole("textbox", { name: "Formula or value for A1" }).fill("=1/0");
  await page.getByRole("textbox", { name: "B1", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "A1, error #DIV/0!" })).toHaveValue("#DIV/0!");

  await page.getByRole("textbox", { name: "Formula or value for B1" }).fill("=A1");
  await page.getByRole("textbox", { name: "A1, error #DIV/0!" }).click();
  await page.getByRole("textbox", { name: "Formula or value for A1" }).fill("=B1");
  await page.getByRole("textbox", { name: "C1", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "A1, error #CIRC!" })).toHaveValue("#CIRC!");
  await expect(page.getByRole("textbox", { name: "B1, error #CIRC!" })).toHaveValue("#CIRC!");
  await page.waitForFunction(() => {
    const saved = localStorage.getItem("lycium_spreadsheet_studio_v1");
    if (!saved) return false;
    const workbook = JSON.parse(saved) as { sheets?: Array<{ data?: Record<string, string> }> };
    return workbook.sheets?.[0]?.data?.A1 === "=B1" && workbook.sheets[0].data?.B1 === "=A1";
  });
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await page.reload();
  await page.getByRole("textbox", { name: "C1", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "A1, error #CIRC!" })).toHaveValue("#CIRC!");
  await expect(page.getByRole("textbox", { name: "B1, error #CIRC!" })).toHaveValue("#CIRC!");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("Spreadsheet Studio profiles a dataset and exports selected cleaning without editing cells", async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem("lycium_spreadsheet_studio_v1"));
  await page.goto("/Lycium/utilities/spreadsheet-studio", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const stored = localStorage.getItem("lycium_spreadsheet_studio_v1");
    return Boolean(stored && JSON.parse(stored).sheets?.[0]?.data?.B4 === "=SUM(B2:B3)");
  });
  const profileButton = page.getByRole("button", { name: "Data profile", exact: true });
  await expect(profileButton).toHaveAttribute("aria-pressed", "false");
  await profileButton.click();
  await expect(profileButton).toHaveAttribute("aria-pressed", "true");
  const panel = page.getByRole("region", { name: "Dataset profile" });
  await expect(panel).toContainText("3 data rows · 2 columns · 0 fully blank rows");
  await expect(panel).toContainText("Cost");
  await expect(panel).toContainText("Number");
  const firstRowIsHeader = panel.getByRole("checkbox", { name: "First row contains headers" });
  await firstRowIsHeader.uncheck();
  await expect(panel).toContainText("4 data rows · 2 columns · 0 fully blank rows");
  await firstRowIsHeader.check();
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export cleaned CSV" }).click();
  expect(await (await download).path()).toBeTruthy();
  await expect(panel.getByRole("status")).toHaveText("Cleaned CSV exported. Your workbook was not changed.");
  await profileButton.click();
  await page.getByRole("textbox", { name: "B4", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Formula or value for B4" })).toHaveValue("=SUM(B2:B3)");
});
