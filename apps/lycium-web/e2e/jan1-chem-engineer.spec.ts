import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

const output = (page: import("@playwright/test").Page) => page.locator(".utility-chem-result output");

test("mole and mass converter accepts copied chemical subscripts", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/mole-mass");
  await page.getByLabel("Formula",{exact:true}).fill("Ca(OH)₂");
  await page.getByRole("combobox",{name:"Convert from",exact:true}).selectOption("moles");
  await page.getByLabel("Amount",{exact:true}).fill("1");
  await expect(output(page)).toContainText("74.095 g");
  await expect(page.locator(".utility-dimensional-chain")).toContainText("74.095");
});

test("molarity accepts the milliliter units used in a lab", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/molarity");
  await page.getByRole("combobox",{name:"Volume units",exact:true}).selectOption("mL");
  await page.getByLabel("Solution volume (mL)",{exact:true}).fill("500");
  await page.getByLabel("Solute amount (mol)",{exact:true}).fill("0.25");
  await expect(output(page)).toHaveText("0.50000 mol/L");
  await page.getByRole("combobox",{name:"Calculate from",exact:true}).selectOption("mass");
  await page.getByLabel("Chemical formula",{exact:true}).fill("NaCl");
  await page.getByLabel("Solute mass (g)",{exact:true}).fill("29.22");
  await expect(output(page)).toHaveText("0.99998 mol/L");
});

test("dilution handles mixed-volume units and clearly labels the result", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/dilution");
  await page.getByRole("combobox",{name:"Stock-volume unit",exact:true}).selectOption("mL");
  await expect(output(page)).toHaveText("V₁ = 100.00");
  await expect(page.getByText("Result unit: mL",{exact:true})).toBeVisible();
  await expect(page.locator(".utility-dilution-visual")).toContainText("0.9 L");
  await page.getByRole("combobox",{name:"Prepared-volume unit",exact:true}).selectOption("mL");
  await page.getByLabel("Final volume (mL)",{exact:true}).fill("1000");
  await expect(output(page)).toHaveText("V₁ = 100.00");
  await expect(page.locator(".utility-dilution-visual")).toContainText("900 mL");
});

test("ionic equation audit shows charge conservation separately from atoms", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/equation-balancer");
  await page.getByLabel("Unbalanced equation",{exact:true}).fill("Fe^2+ + Cl^- -> FeCl2");
  const grid = page.locator(".utility-atom-conservation-grid");
  await expect(grid.getByText("Net charge",{exact:true})).toBeVisible();
  await expect(grid.getByText("1 / 0",{exact:true})).toBeVisible();
  await expect(grid.getByText("0 / 0",{exact:true})).toBeVisible();
  await page.getByLabel("Unbalanced equation",{exact:true}).fill("H2 + O2 -> H2O");
  await expect(grid.getByText("Net charge",{exact:true})).toHaveCount(0);
});

test("half-life graph expands for later quantities and inverse solves", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/half-life-calculator");
  await page.getByLabel("Elapsed time",{exact:true}).fill("30");
  await expect(output(page)).toHaveText("1.5625");
  const graph = page.getByRole("img",{name:/Exponential decay/});
  await expect(graph).toHaveAttribute("aria-label",/0–7\.5 half-lives/);
  await expect(graph.locator("circle.utility-chart-point")).toHaveAttribute("cx","460.8");
  await expect(graph.getByText("At 30: 1.5625",{exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Solve for",exact:true}).selectOption("time");
  await page.getByLabel("Remaining quantity",{exact:true}).fill("25");
  await expect(output(page)).toHaveText("10 time units");
  await expect(graph.getByText("At 10: 25",{exact:true})).toBeVisible();
});

test("physical constants search recognizes pasted ASCII symbols and values", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/physical-constants");
  const constants = page.locator(".utility-constants-list").getByRole("listitem");
  await page.getByLabel("Search constants",{exact:true}).fill("g0");
  await expect(constants).toHaveCount(1);
  await expect(constants).toContainText("Standard gravity");
  await page.getByLabel("Search constants",{exact:true}).fill("6.62607015e-34");
  await expect(constants).toHaveCount(1);
  await expect(constants).toContainText("Planck constant");
  await page.getByRole("combobox",{name:"Category",exact:true}).selectOption("mechanical");
  await expect(page.getByText("No constants match this search and category.",{exact:true})).toBeVisible();
});

test("Ohm's law carries a solved voltage into a new unknown", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/ohms-law");
  await expect(output(page)).toHaveText("12 V");
  await page.getByRole("combobox",{name:"Solve for",exact:true}).selectOption("current");
  await expect(page.getByLabel("Voltage (V)",{exact:true})).toHaveValue("12");
  await expect(output(page)).toHaveText("2 A");
  await page.getByRole("combobox",{name:"Solve for",exact:true}).selectOption("resistance");
  await expect(page.getByLabel("Current (A)",{exact:true})).toHaveValue("2");
  await expect(output(page)).toHaveText("6 Ω");
});

test("voltage divider reuses calculated output when solving a resistor", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/voltage-divider");
  await expect(output(page)).toHaveText("8 V");
  await page.getByRole("combobox",{name:"Solve for",exact:true}).selectOption("r2");
  await expect(page.getByLabel("Output voltage (V)",{exact:true})).toHaveValue("8");
  await expect(output(page)).toHaveText("2000 Ω");
  await page.getByRole("combobox",{name:"Solve for",exact:true}).selectOption("r1");
  await expect(page.getByLabel("Lower resistor R₂ (Ω)",{exact:true})).toHaveValue("2000");
  await expect(output(page)).toHaveText("1000 Ω");
});

test("resistor decoder offers role-valid colors and restores each band configuration", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/resistor-color-code");
  const first = page.getByRole("combobox",{name:"Band 1 color",exact:true});
  await expect(first.locator('option[value="gold"]')).toHaveCount(0);
  const fourth = page.getByRole("combobox",{name:"Band 4 color",exact:true});
  await expect(fourth.locator('option[value="black"]')).toHaveCount(0);
  await fourth.selectOption("silver");
  await expect(output(page)).toHaveText("1 kΩ ±10%");
  await page.getByRole("combobox",{name:"Resistor bands",exact:true}).selectOption("6");
  await expect(page.getByRole("combobox",{name:"Band 6 color",exact:true}).locator('option[value="silver"]')).toHaveCount(0);
  await expect(output(page)).toContainText("ppm/°C");
  await page.getByRole("combobox",{name:"Resistor bands",exact:true}).selectOption("4");
  await expect(fourth).toHaveValue("silver");
  await expect(output(page)).toHaveText("1 kΩ ±10%");
});
