import { expect, test } from "@playwright/test";

test("inserts the shared Periodic Table renderer into a slide", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run scientific insertion once on desktop Chromium.");
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByText("Instrument", { exact: true }).click();
  await page.getByRole("button", { name: "Periodic Table", exact: true }).first().click();
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Embedded Periodic Table"]').getByRole("grid", { name: "Periodic table of elements" })).toBeVisible();
});

test("selects an element in an interactive Periodic Table nested in a slide", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run nested Periodic Table interaction once on desktop Chromium.");
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByText("Instrument", { exact: true }).click();
  await page.getByRole("button", { name: "Periodic Table", exact: true }).first().click();
  // Embedded applications intentionally don't receive pointer events in the editor
  // preview, where clicks must select and move the slide object. Verify learner input
  // in playback, where the nested application has its normal interaction permissions.
  await page.getByRole("button", { name: "Present", exact: true }).click();
  const periodicTable = page.frameLocator('iframe[title="Embedded Periodic Table"]');
  await expect(periodicTable.getByRole("heading", { name: "Chlorine" })).toBeVisible();
  await periodicTable.getByRole("gridcell", { name: "Carbon, atomic number 6" }).click();
  await expect(periodicTable.getByRole("heading", { name: "Carbon" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("embeds an interactive Molecule Studio with stateful learner interaction", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run nested Molecule Studio interaction once on desktop Chromium.");
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByText("Instrument", { exact: true }).click();
  await page.getByRole("button", { name: "Molecule Studio", exact: true }).click();
  await page.getByRole("button", { name: "Present", exact: true }).click();
  const molecule = page.frameLocator('iframe[title="Embedded Molecule Studio"]');
  await expect(molecule.getByRole("application", { name: "Molecule construction canvas" })).toBeVisible();
  await expect(molecule.getByRole("heading", { name: "Molecule Studio", exact: true })).toHaveCount(0);
  await molecule.getByRole("button", { name: "C", exact: true }).click();
  const canvas = molecule.getByRole("application", { name: "Molecule construction canvas" });
  await canvas.click({ position: { x: 470, y: 270 } });
  await expect(molecule.locator(".molecule-properties")).toContainText("C");
  await page.screenshot({ path: testInfo.outputPath(`slideshow-molecule-embed-${testInfo.project.name}.png`) });
});

test("inserts a user's saved Blackboard with its source document", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the saved-board insertion workflow once on desktop Chromium.");
  const board = { version: 1, id: "e2e-saved-board", title: "My bonding sketch", objects: [], assets: [], settings: { background: "whiteboard", snapToGrid: false, shapeRecognition: true, gridSize: 24 } };
  await page.addInitScript(value => { localStorage.setItem("lycium-blackboard-index-v1", JSON.stringify([value.id])); localStorage.setItem(`lycium-blackboard-v1:${value.id}`, JSON.stringify(value)); }, board);
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await page.getByText("Instrument", { exact: true }).click();
  await page.getByRole("button", { name: "Choose saved Blackboard…" }).click();
  await page.getByRole("button", { name: "My bonding sketch" }).click();
  await expect(page.locator('.slideshow-slide [data-object-id]')).toHaveCount(1);
});

test("creates and opens the complete chemistry demonstration lecture", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the long-form presentation workflow once on desktop Chromium.");
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Atomic structure lecture/ }).click();
  await expect(page.getByRole("textbox", { name: "Presentation title" })).toHaveValue("Atomic Structure: From Nuclei to Ions");
  await expect(page.locator(".slideshow-thumb")).toHaveCount(17);
  await page.getByRole("button", { name: "Present from beginning" }).click();
  await expect(page.locator(".slideshow-present-slide")).toHaveAttribute("aria-label", "Atoms: the architecture of matter");
});
