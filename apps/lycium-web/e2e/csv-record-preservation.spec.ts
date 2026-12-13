import { expect, test } from "@playwright/test";

test("preserves explicit blank CSV records and maps reordered JSON keys by name", async ({ page }) => {
  await page.goto("/Lycium/utilities/csv-json-converter");
  await page.getByRole("textbox", { name: "CSV input (first row contains unique headers)" }).fill("a,b\n,\n\n1,2");
  await expect(page.getByRole("textbox", { name: "JSON output" })).toHaveValue(
    JSON.stringify([{ a: "", b: "" }, { a: "1", b: "2" }], null, 2),
  );
  await page.getByRole("combobox", { name: "Conversion direction" }).selectOption("json-csv");
  await page.getByRole("textbox", { name: "JSON input (array of objects)" }).fill('[{"a":1,"b":2},{"b":4,"a":3}]');
  await expect(page.getByRole("textbox", { name: "CSV output" })).toHaveValue("a,b\n1,2\n3,4");
});
