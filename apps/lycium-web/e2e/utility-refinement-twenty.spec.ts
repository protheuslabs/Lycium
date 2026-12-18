import { expect, test } from "@playwright/test";

const controls = [
  ["regex-tester", "Copy regex literal"],
  ["dice-simulator", "Roll 2d20"],
  ["cron-builder", "Apply"],
  ["batch-renamer", "Select files to rename"],
  ["file-checksum", "Select file to hash"],
  ["dev-encoding", "Generate UUID"],
  ["markdown-table", "Import tab-separated cells"],
  ["text-diff", "Next change"],
  ["barcode-generator", "Copy encoded value"],
  ["qr-generator", "Swap colors"],
  ["password-generator", "Clear secrets"],
  ["color-contrast-studio", "Swap foreground and background"],
  ["json-schema", "Load example"],
  ["svg-optimizer", "Remove width and height when viewBox exists"],
  ["csv-json-converter", "Copy result"],
  ["json-studio", "Sort object keys"],
  ["markdown-editor", "Table"],
  ["writing-clarity", "Copy readability report"],
  ["responsive-preview", "Small phone (320×568)"],
  ["decision-matrix", "Total criterion weight"],
] as const;

for (const [route, control] of controls) {
  test(`${route} exposes its refined workspace`, async ({ page }) => {
    await page.goto(`/Lycium/utilities/${route}`);
    const workspace = page.locator(".utility-refined");
    await expect(workspace).toBeVisible();
    if (route === "batch-renamer" || route === "file-checksum") {
      await expect(workspace.getByLabel(control, { exact: true })).toHaveAttribute("type", "file");
    } else if (route === "markdown-table") {
      await expect(workspace.locator("summary")).toHaveText(control);
    } else if (route === "svg-optimizer") {
      await expect(workspace.getByLabel(control)).toBeVisible();
    } else if (route === "decision-matrix") {
      await expect(workspace.getByText(/Total criterion weight/)).toContainText(control);
    } else {
      await expect(workspace.getByRole("button", { name: control, exact: true })).toBeVisible();
    }
  });
}

test("cron imports valid expressions and rejects invalid ones", async ({ page }) => {
  await page.goto("/Lycium/utilities/cron-builder");
  const input = page.getByLabel("Import cron expression");
  await input.fill("15 8 * * 1-5");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("code[aria-label='Cron expression']")).toHaveText("15 8 * * 1-5");
  await input.fill("90 * * * *");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".utility-refined").getByRole("alert")).toContainText("Minute");
  await expect(page.locator("code[aria-label='Cron expression']")).toHaveText("15 8 * * 1-5");
});

test("table import validates shape before replacing cells", async ({ page }) => {
  await page.goto("/Lycium/utilities/markdown-table");
  await page.getByText("Import tab-separated cells").click();
  await page.getByLabel("Tab-separated table").fill("Name\tScore\nAda\t9");
  await page.getByRole("button", { name: "Replace table" }).click();
  await expect(page.getByLabel("Header 1")).toHaveValue("Name");
  await expect(page.getByLabel("Row 1 Col 2")).toHaveValue("9");
  await page.getByLabel("Tab-separated table").fill("A\tB\nC");
  await page.getByRole("button", { name: "Replace table" }).click();
  await expect(page.locator(".utility-refined").getByRole("alert")).toContainText("rectangular");
});

test("sorting JSON keys preserves arrays and nested values", async ({ page }) => {
  await page.goto("/Lycium/utilities/json-studio");
  const input = page.getByLabel("JSON editor");
  await input.fill('{"z":[{"b":2,"a":1}],"a":0}');
  await page.getByRole("button", { name: "Sort object keys" }).click();
  await expect(input).toHaveValue('{\n  "a": 0,\n  "z": [\n    {\n      "a": 1,\n      "b": 2\n    }\n  ]\n}');
});
