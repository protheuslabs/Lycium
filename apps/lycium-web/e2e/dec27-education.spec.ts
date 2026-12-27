import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("element symbol matches have priority and Enter selects", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/element-lookup");
  const search = page.getByRole("textbox",{name:"Search by element name, symbol, or atomic number"});
  await search.fill("C");
  await expect(page.getByRole("listbox",{name:"Matching elements"}).getByRole("option").first()).toContainText("Carbon");
  await search.press("Enter");
  await expect(page.locator(".utility-element-card h3")).toHaveText("Carbon");
});
test("molar mass pasted subscripts and invalid copy state", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/molar-mass");
  const input=page.getByLabel("Chemical formula");
  await input.fill("H₂O");
  await expect(page.locator(".utility-chem-result output")).toHaveText("18.015 g/mol");
  await input.fill("Xx");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("Unknown element");
  await expect(page.getByRole("button",{name:"Copy result"})).toHaveCount(0);
});
test("equation balancing retains charge and phase and no invalid copy", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/equation-balancer");
  const input=page.getByLabel("Unbalanced equation");
  await input.fill("Ag^+(aq) + Cl^-(aq) -> AgCl(s)");
  await expect(page.locator(".utility-chem-result output")).toHaveText("Ag^+(aq) + Cl^-(aq) → AgCl(s)");
  await input.fill("invalid");
  await expect(page.getByRole("button",{name:"Copy result"})).toHaveCount(0);
});
test("random dataset correlation rejects impossible counts and labels transformed data", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/random-dataset-generator");
  await page.getByLabel("Target correlation (r)").check();
  await page.getByLabel("Rows (1–1,000)").fill("2");
  await expect(page.locator(".utility-chemistry [role=alert]")).toContainText("at least three");
  await expect(page.getByRole("button",{name:"Download CSV"})).toHaveCount(0);
  await page.getByLabel("Rows (1–1,000)").fill("20");
  await expect(page.locator(".utility-finance-detail")).toContainText("transformed y bounds");
});
test("hypothesis calculator refuses blanks and unequal totals", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/hypothesis-testing");
  await page.getByLabel("Sample mean (x̄)").fill("");
  await expect(page.locator(".utility-chemistry > [role=alert]")).toBeVisible();
  await expect(page.locator(".utility-verdict")).toHaveCount(0);
  await page.getByLabel("Statistical test").selectOption("chi-square-gof");
  await page.getByLabel("Expected counts (comma-separated)").fill("20,25,25,25");
  await expect(page.locator(".utility-chemistry > [role=alert]")).toContainText("same positive total");
});
test("boolean algebra accepts grouped complement and right associative implication", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/boolean-algebra");
  const input=page.getByLabel("Boolean expression");
  await input.fill("(A+B)'");
  await expect(page.getByRole("table",{name:"Truth table"})).toBeVisible();
  await expect(page.getByRole("table",{name:"Truth table"}).getByRole("row").nth(1).getByRole("cell").last()).toHaveText("1");
  await input.fill("A -> B -> C");
  await expect(page.getByRole("table",{name:"Truth table"}).getByRole("row").nth(3).getByRole("cell").last()).toHaveText("1");
});
