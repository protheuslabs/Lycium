import { expect, test } from "@playwright/test";

test("builds, balances, and preserves a reaction across views", async ({ page }) => {
  await page.goto("/Lycium/tools/reaction");
  await expect(page.getByRole("heading", { name: "Construct and balance the reaction" })).toBeVisible();
  const paste = page.getByLabel("Paste equation");
  await paste.fill("C3H8 + O2 -> CO2 + H2O");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  const coefficient = page.getByRole("spinbutton", { name: "C3H8 coefficient", exact: true });
  await coefficient.fill("10000");
  await expect(coefficient).toHaveValue("9999");
  await coefficient.fill("1");
  const charge = page.getByLabel("charge").first();
  await charge.fill("1.5");
  await expect(charge).toHaveValue("1");
  await charge.fill("0");
  await page.getByRole("button", { name: "Balance equation" }).click();
  await expect(page.getByText("Equation balanced with the smallest whole-number ratio.")).toBeVisible();
  await expect(page.getByText("Atoms and charge are conserved.")).toBeVisible();
  const oxygenCoefficient = page.getByRole("spinbutton", { name: "O2 coefficient", exact: true });
  await expect(oxygenCoefficient).toHaveValue("5");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(oxygenCoefficient).toHaveValue("1");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(oxygenCoefficient).toHaveValue("5");

  await page.getByRole("button", { name: "Particle View" }).click();
  await expect(page.getByRole("heading", { name: "See ratios, products, and leftovers" })).toBeVisible();
  await expect(page.getByText("C3H8").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "React", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "React", exact: true }).click();
  await expect(page.getByText(/complete reaction batches/)).toBeVisible();

  await page.getByRole("button", { name: "Stoichiometry" }).click();
  await expect(page.getByRole("heading", { name: "Connect particle ratios to measurable quantities" })).toBeVisible();
  await page.getByLabel("C3H8 initial amount", { exact: true }).fill("2");
  await page.getByLabel("O2 initial amount", { exact: true }).fill("3");
  await expect(page.getByText("0.6 mol", { exact: true })).toBeVisible();
  await expect(page.getByText("O2", { exact: true }).last()).toBeVisible();
  await page.getByLabel("C3H8 initial amount", { exact: true }).fill("");
  await page.getByLabel("O2 initial amount", { exact: true }).fill("");
  await expect(page.getByText("Enter at least one reactant quantity.")).toBeVisible();
});

test("keeps all Reaction Studio views reachable on a phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Lycium/tools/reaction");
  await expect(page.getByRole("button", { name: "Equation Builder" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Particle View" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stoichiometry" })).toBeVisible();
  await page.getByRole("button", { name: "Particle View" }).click();
  await expect(page.getByRole("button", { name: "React", exact: true })).toBeVisible();
});

