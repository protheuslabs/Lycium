import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const moleculePath = "/Lycium/tools/molecule";

test("builds, edits, and restores a Lewis structure", async ({ page }) => {
  await page.goto(moleculePath);
  await expect(page.getByRole("heading", { name: "Molecule Studio" })).toBeVisible();
  await expect(page.locator(".molecule-atom")).toHaveCount(1);
  await expect(page.locator(".molecule-properties dd").filter({hasText:/^H$/})).toBeVisible();
  await page.getByLabel("Example").selectOption("water");
  await expect(page.getByText("H2O", { exact: true })).toBeVisible();
  await expect(page.getByText("18.015 g/mol", { exact: true })).toBeVisible();
  await expect(page.getByText("Electron counts are consistent.")).toBeVisible();
  await page.getByRole("button", { name: "Clear molecule" }).click();
  await expect(page.getByText("Add atoms to begin.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("H2O", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByText("Add atoms to begin.")).toBeVisible();
});

test("generates verified molecules, asks for isomer choice, and preserves the canvas on unsupported input", async ({ page }) => {
  await page.goto(moleculePath);
  const input = page.getByLabel("Generate verified molecule");
  await input.fill("C2H6O");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(page.getByRole("group", { name: "Choose a verified structure" })).toBeVisible();
  await page.getByRole("button", { name: /Ethanol/ }).click();
  await expect(page.locator(".molecule-atom")).toHaveCount(9);
  await expect(page.getByText("C2H6O", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".molecule-atom")).toHaveCount(1);
  await input.fill("C7H99");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(page.getByText(/No verified structure is available/)).toBeVisible();
  await expect(page.locator(".molecule-atom")).toHaveCount(1);
});

test("submits a named structure with Enter, fits its target geometry, and undoes one generated document", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByLabel("Example").selectOption("water");
  await page.getByRole("button", { name: "Zoom in" }).click();
  const canvas = page.getByRole("application", { name: "Molecule construction canvas" });
  const before = await canvas.locator("g").first().getAttribute("transform");

  const input = page.getByLabel("Generate verified molecule");
  await input.fill("propane");
  await input.press("Enter");
  await expect(page.locator(".molecule-atom")).toHaveCount(11);
  await expect(page.getByText("C3H8", { exact: true })).toBeVisible();
  await expect(page.getByText("Electron counts are consistent.")).toBeVisible();
  const fitted = await canvas.locator("g").first().getAttribute("transform");
  expect(fitted).not.toBe(before);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".molecule-atom")).toHaveCount(3);
  await expect(page.getByText("H2O", { exact: true })).toBeVisible();
});

test("toggles skeletal hydrogens and validation overlays while preserving the document", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByRole("button", { name: "Example" }).locator("xpath=..").getByRole("combobox").selectOption("water");
  await expect(page.locator(".molecule-atom")).toHaveCount(3);
  const hydrogenToggle = page.locator(".molecule-hydrogen-toggle");
  await expect(hydrogenToggle).toHaveAttribute("aria-pressed", "true");
  await hydrogenToggle.click();
  await expect(hydrogenToggle).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".molecule-atom")).toHaveCount(1);
  await expect(page.getByText("H2O", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Add lone electron pair" }).click();
  const canvas = page.getByRole("application", { name: "Molecule construction canvas" });
  const oxygen = canvas.locator(".molecule-atom").first();
  await oxygen.click({ position: { x: 10, y: 10 } });
  await expect(page.locator(".molecule-atom")).toHaveCount(1);

  const validationToggle = page.locator(".molecule-validation-toggle");
  await expect(validationToggle).toHaveAttribute("aria-pressed", "false");
  await validationToggle.click();
  await expect(validationToggle).toHaveAttribute("aria-pressed", "true");
  await oxygen.click({ position: { x: 10, y: 10 } });
  await expect(canvas.locator(".molecule-atom").first()).toHaveAttribute("data-validation", "inconsistent");
  await expect(canvas.locator(".molecule-validation-overlay-ring")).toHaveCount(1);
  await hydrogenToggle.click();
  await expect(canvas.locator(".molecule-atom")).toHaveCount(3);
  await expect(canvas.locator(".molecule-validation-overlay-ring")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("H2O", { exact: true })).toBeVisible();
});

test("renders curated single, double, and triple bonds with native SVG geometry", async ({ page }) => {
  await page.goto(moleculePath);
  const fixtures = resolve(process.cwd(), "../../docs/course-production/fixtures");
  mkdirSync(fixtures, { recursive: true });
  const input = page.getByLabel("Generate verified molecule");
  for (const [formula, lines] of [["H2", 1], ["O2", 2], ["N2", 3]] as const) {
    await input.fill(formula);
    await input.press("Enter");
    await expect(page.locator(".molecule-atom")).toHaveCount(2);
    await expect(page.locator(".molecule-bond line:not(.molecule-bond-hit)")).toHaveCount(lines);
    await page.locator(".molecule-canvas").screenshot({ path: join(fixtures, `molecule-${formula}-bond.png`) });
  }
  await input.fill("H3O+");
  await input.press("Enter");
  await expect(page.locator(".molecule-atom")).toHaveCount(4);
  await expect(page.locator(".molecule-atom-charge")).toHaveText("+");
  await expect(page.locator(".molecule-properties dd").last()).toHaveText("1");
  await page.screenshot({ path: join(fixtures, "molecule-hydronium-standalone.png"), fullPage: true });
});

test("places an explicit atom and exposes the educational editing tools", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByRole("button",{name:"Clear molecule"}).click();
  await page.getByRole("button", { name: "O", exact: true }).first().click();
  const canvas = page.getByRole("application", { name: "Molecule construction canvas" });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Molecule canvas is unavailable.");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2 + 80, box.y + box.height / 2);
  await expect(page.locator(".molecule-atom")).toHaveCount(1);
  await expect(page.getByText("O", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("15.999 g/mol", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add lone electron pair" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Increase formal charge" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Double bond" })).toBeVisible();
});

test("selects and deletes one bond without deleting its atoms", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByLabel("Example").selectOption("water");
  await expect(page.locator(".molecule-bond")).toHaveCount(2);
  await page.locator(".molecule-bond line:not(.molecule-bond-hit)").first().click();
  await page.getByRole("button", { name: "Delete selected atom or bond" }).click();
  await expect(page.locator(".molecule-bond")).toHaveCount(1);
  await expect(page.locator(".molecule-atom")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".molecule-bond")).toHaveCount(2);
});

test("drags from an atom to create one bonded atom", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByRole("button",{name:"Clear molecule"}).click();
  await page.getByRole("button", { name: "C", exact: true }).first().click();
  const canvas = page.getByRole("application", { name: "Molecule construction canvas" });
  const canvasBox = await canvas.boundingBox();
  if (!canvasBox) throw new Error("Molecule canvas is unavailable.");
  await page.mouse.click(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  await page.getByRole("button", { name: "O", exact: true }).first().click();
  await page.getByRole("button", { name: "Single bond" }).click();
  const carbon = page.locator(".molecule-atom").first();
  const carbonBox = await carbon.boundingBox();
  if (!carbonBox) throw new Error("Carbon atom is unavailable.");
  await page.mouse.move(carbonBox.x + carbonBox.width / 2, carbonBox.y + carbonBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(carbonBox.x + carbonBox.width / 2 + 110, carbonBox.y + carbonBox.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".molecule-atom")).toHaveCount(2);
  await expect(page.locator(".molecule-bond")).toHaveCount(1);
  await expect(page.locator(".molecule-properties dd").filter({ hasText: /^CO$/ })).toBeVisible();
});

test("connects existing atoms directly from selection handles", async ({ page }) => {
  await page.goto(moleculePath);
  await page.getByRole("button",{name:"Clear molecule"}).click();
  const canvas = page.getByRole("application", { name: "Molecule construction canvas" });
  const canvasBox = await canvas.boundingBox();
  if (!canvasBox) throw new Error("Molecule canvas is unavailable.");
  await page.getByRole("button", { name: "C", exact: true }).first().click();
  await page.mouse.click(canvasBox.x + canvasBox.width / 2 - 70, canvasBox.y + canvasBox.height / 2);
  await page.getByRole("button", { name: "O", exact: true }).first().click();
  await page.mouse.click(canvasBox.x + canvasBox.width / 2 + 70, canvasBox.y + canvasBox.height / 2);
  const atoms = page.locator(".molecule-atom");
  const carbonBox = await atoms.nth(0).boundingBox();
  const handleBox = await page.locator(".molecule-connection-handle").first().boundingBox();
  if (!carbonBox || !handleBox) throw new Error("Connection controls are unavailable.");
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(carbonBox.x + carbonBox.width / 2, carbonBox.y + carbonBox.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".molecule-bond")).toHaveCount(1);
  await expect(page.locator(".molecule-atom")).toHaveCount(2);
});
