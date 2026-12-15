import { expect, test } from "@playwright/test";

test("Spreadsheet Studio shows formula errors, resolves workbook cycles, and restores edits", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "light");
    if (!sessionStorage.getItem("spreadsheet-studio-test-initialized")) {
      localStorage.removeItem("lycium_spreadsheet_studio_v1");
      sessionStorage.setItem("spreadsheet-studio-test-initialized", "true");
    }
  });
  await page.goto("/Lycium/utilities/spreadsheet-studio", { waitUntil: "domcontentloaded" });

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
