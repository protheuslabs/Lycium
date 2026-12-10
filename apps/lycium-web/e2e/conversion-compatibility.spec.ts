import { expect, test, type Page } from "@playwright/test";

async function openQuickTool(page: Page, name: string) {
  await page.goto("/Lycium/tools/atom");
  await page.getByRole("button", { name: "Quick Tools", exact: true }).click();
  const launcher = page.getByRole("dialog", { name: "Quick Tools" });
  await launcher.getByRole("textbox", { name: "Search utilities" }).fill(name);
  await launcher.getByRole("button", { name: `Open ${name}`, exact: true }).click();
  return page.getByRole("dialog", { name, exact: true });
}

test("number base accepts binary and octal prefixes in standalone and Quick Tools", async ({ page }) => {
  await page.goto("/Lycium/utilities/number-base-converter");
  await page.getByLabel("From base").selectOption("2");
  await page.getByLabel("Whole number").fill("-0B1010");
  await expect(page.locator('[aria-label="All base equivalents"]')).toContainText("Decimal (base 10)-10");
  await page.getByLabel("Whole number").fill("0b102");
  await expect(page.getByText("Digit 2 is not valid in base 2.")).toBeVisible();

  const dialog = await openQuickTool(page, "Number Base Converter");
  await dialog.getByLabel("From base").selectOption("8");
  await dialog.getByLabel("Whole number").fill("0o377");
  await expect(dialog.locator('[aria-label="All base equivalents"]')).toContainText("Hexadecimal (base 16)FF");
});

test("unit converter keeps valid recent pairs when stored units are no longer supported", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "lycium.unit-converter.recent-pairs";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify([
      { category: "length", from: "retired", to: "km" },
      { category: "mass", from: "kg", to: "mi" },
      { category: "temperature", from: "°F", to: "°C" },
    ]));
  });
  await page.goto("/Lycium/utilities/unit-converter");
  const results = page.getByRole("region", { name: "Recent conversion pairs" });
  await results.getByRole("button", { name: "Fahrenheit → Celsius", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Value to convert" }).fill("32");
  await expect(page.getByRole("spinbutton", { name: "Converted value" })).toHaveValue("0");

  await expect.poll(() => page.evaluate(() => localStorage.getItem("lycium.unit-converter.recent-pairs"))).toContain('"from":"°F","to":"°C"');
  const dialog = await openQuickTool(page, "Unit Converter");
  await dialog.getByRole("button", { name: "Fahrenheit → Celsius", exact: true }).click();
  await expect(dialog.getByLabel("Convert from")).toHaveValue("°F");
  await expect(dialog.getByLabel("Convert to")).toHaveValue("°C");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lycium.unit-converter.recent-pairs"))).not.toContain("retired");
});
