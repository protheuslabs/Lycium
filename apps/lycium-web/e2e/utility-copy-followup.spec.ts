import { expect, test } from "@playwright/test";

const actions = [
  ["algorithm-visualizer", "Copy current array"], ["argument-mapper", "Copy argument outline"],
  ["boolean-algebra", "Copy simplified expression"], ["business-model-canvas", "Copy canvas outline"],
  ["design-helpers", "Copy aspect ratio"], ["digital-declutter", "Copy remaining tasks"],
  ["distraction-log", "Copy distraction totals"], ["duplicate-file-finder", "Copy duplicate report"],
  ["event-planner", "Copy event checklist"], ["family-organizer", "Copy open family tasks"],
  ["favicon-generator", "Copy SVG markup"], ["file-converter", "Copy conversion details"],
  ["form-builder", "Copy form outline"], ["image-converter", "Copy image settings"],
  ["image-metadata", "Copy image details"], ["image-redactor", "Copy redaction settings"],
  ["image-to-pdf", "Copy page order"], ["invoice-studio", "Copy invoice totals"],
  ["kpi-dashboard", "Copy KPI report"], ["random-picker", "Copy selection results"],
] as const;

for (const [route, label] of actions) {
  test(`${route} exposes its contextual copy action`, async ({ page }) => {
    await page.goto(`/Lycium/utilities/${route}`);
    if (route === "random-picker") await page.getByRole("button", { name: "Pick randomly" }).click();
    await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
  });
}

test("argument outline copies current edits", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async (text: string) => { document.documentElement.dataset.copiedText = text; },
    } });
  });
  await page.goto("/Lycium/utilities/argument-mapper");
  await page.getByLabel("Central Claim / Thesis").fill("Open textbooks improve access.");
  await page.getByRole("button", { name: "Copy argument outline" }).click();
  await expect(page.getByRole("button", { name: "Copied", exact: true }).first()).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-copied-text")).toContain("Open textbooks improve access.");
});
