import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("fraction calculator accepts trailing decimal point", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/fraction-calculator");
  await page.getByLabel("First fraction").fill("12.");
  await expect(page.locator(".utility-chem-result output")).toHaveText("12 3/4 = 12.75");
});
test("empirical formula canonicalizes chemical symbols and refuses duplicate aliases", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/empirical-formula");
  await page.getByLabel("Composition type").selectOption("mass");
  await page.getByLabel("Element symbols (same order)").fill("h, oxygen");
  await page.getByLabel("Element masses (g)").fill("2, 16");
  await expect(page.locator(".utility-chem-result output")).toHaveText("H2O");
  await page.getByLabel("Element symbols (same order)").fill("H, hydrogen");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("only once");
});
test("gas law reports an unrepresentable output unit", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/ideal-gas-law");
  await page.getByLabel("Amount (mol)").fill("1e304");
  await page.getByLabel("Pressure unit").selectOption("Pa");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("numeric range");
  await expect(page.locator(".utility-chem-result output")).toHaveText("—");
});
test("pH requires a known value different from the selected solve-for variable", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/ph-calculator");
  await page.getByLabel("pOH", {exact:true}).fill("");
  await page.getByLabel("pH", {exact:true}).fill("3");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("selected unknown blank");
  await page.getByLabel("pH", {exact:true}).fill("");
  await page.getByLabel("pOH", {exact:true}).fill("4");
  await expect(page.locator(".utility-chem-result output")).toHaveText("pH = 10");
});
test("half-life rejects an infinite known half-life", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/half-life-calculator");
  await page.getByLabel("Half-life", {exact:true}).fill("Infinity");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("finite");
  await page.getByLabel("Half-life", {exact:true}).fill("5");
  await expect(page.locator(".utility-chem-result output")).toHaveText("25");
});
test("kinematics rejects negative elapsed time and retains small positive roots", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/kinematics-calculator");
  await page.getByRole("textbox",{name:"Time t (s)",exact:true}).fill("-2");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("nonnegative");
  await page.getByLabel("Equation").selectOption("displacement");
  await page.getByLabel("Solve for").selectOption("time");
  await page.getByRole("textbox",{name:"Initial velocity u (m/s)",exact:true}).fill("1e12");
  await page.getByRole("textbox",{name:"Acceleration a (m/s²)",exact:true}).fill("1");
  await page.getByRole("textbox",{name:"Displacement s (m)",exact:true}).fill("1");
  await expect(page.locator(".utility-chem-result output")).toHaveText("1e-12 s");
});
test("torque is exactly zero when force opposes its lever", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/torque-calculator");
  await page.getByLabel("Angle between force and arm (°)").fill("180");
  await expect(page.locator(".utility-chem-result output")).toHaveText("0 N·m");
});
test("stress and strain do not render infinite stress", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/stress-strain-calculator");
  await page.getByLabel("Tensile force (N)").fill("1e300");
  await page.getByLabel("Cross-sectional area (m²)").fill("1e-20");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("numeric range");
  await expect(page.locator(".utility-chem-result output")).toHaveText("—");
});
test("Reynolds number rejects unrepresentable results", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/reynolds-number");
  await page.getByLabel("Fluid density ρ (kg/m³)").fill("1e200");
  await page.getByLabel("Mean velocity v (m/s)").fill("1e200");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("numeric range");
  await expect(page.locator(".utility-chem-result output")).toHaveText("—");
});
