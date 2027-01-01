import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";

async function open(page: Page, tool: string) {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto(`/Lycium/utilities/${tool}`, { waitUntil: "domcontentloaded" });
}
async function downloaded(page: Page, label: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: label, exact: true }).click();
  const file = await pending;
  return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
}

test("Diagram Studio restores a deleted component and its incident connection", async ({ page }) => {
  await open(page, "diagram-studio");
  await expect(page.locator(".diagram-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("button", { name: "Process", exact: true }).click();
  await page.getByRole("textbox", { name: "Component name" }).fill("Intake");
  await page.getByRole("button", { name: "Decision", exact: true }).click();
  await page.getByRole("combobox", { name: "Connect to component" }).selectOption({ label: "Intake" });
  await page.getByRole("button", { name: "Connect components" }).click();
  await page.getByRole("textbox", { name: /^Connection label / }).fill("Evaluates");
  await page.getByRole("button", { name: "Delete selected component" }).click();
  await expect(page.getByRole("button", { name: "Decision Decision" })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: /^Connection label / })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo deletion" }).click();
  await expect(page.getByRole("button", { name: "Decision Decision" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^Connection label / })).toHaveValue("Evaluates");
  await expect(page.getByRole("button", { name: "Undo deletion" })).toBeDisabled();
  await expect(page.locator(".diagram-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("textbox", { name: /^Connection label / })).toHaveValue("Evaluates");
});

test("Architecture Designer exports escaped Mermaid documentation without changing the JSON", async ({ page }, testInfo) => {
  await open(page, "architecture-designer");
  await expect(page.locator(".diagram-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("textbox", { name: "Document name" }).fill("Service map");
  await page.getByRole("button", { name: "API", exact: true }).click();
  await page.getByRole("textbox", { name: "Component name" }).fill('API "public"');
  await page.getByRole("button", { name: "Database", exact: true }).click();
  await page.getByRole("combobox", { name: "Connect to component" }).selectOption({ label: 'API "public"' });
  await page.getByRole("button", { name: "Connect components" }).click();
  await page.getByRole("textbox", { name: /^Connection label / }).fill("Read | Write");
  const before = JSON.parse((await downloaded(page, "Export diagram")).bytes.toString());
  const mermaid = await downloaded(page, "Export Mermaid");
  expect(mermaid.name).toBe("service-map.mmd");
  expect(mermaid.bytes.toString()).toBe('flowchart LR\n  n0["API #34;public#34;"]\n  n1["Database"]\n  n1 -->|"Read #124; Write"| n0\n');
  expect(JSON.parse((await downloaded(page, "Export diagram")).bytes.toString())).toEqual(before);
  await page.screenshot({ path: testInfo.outputPath("architecture-mermaid.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("Floor Plan Designer adds a door into an exact non-grid opening gap", async ({ page }) => {
  await open(page, "floor-plan-designer");
  await expect(page.locator(".floor-plan-save-state")).toHaveText("Saved", { timeout: 20_000 });
  const plan = JSON.parse((await downloaded(page, "Export editable plan")).bytes.toString());
  plan.grid = 0.5;
  plan.openings = [{ id: "wide", kind: "window", side: "north", offset: 0, width: 5.1 }];
  await page.locator('input[type="file"]').setInputFiles({ name: "gap.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(plan)) });
  await expect(page.locator(".floor-plan-message")).toContainText("Imported");
  await page.getByRole("button", { name: "Add door" }).click();
  await expect(page.getByRole("list", { name: "Objects in this plan" })).toContainText("door · north");
  const after = JSON.parse((await downloaded(page, "Export editable plan")).bytes.toString());
  expect(after.openings[1]).toMatchObject({ kind: "door", offset: 5.1, width: 0.9 });
});

test("Floor Plan SVG excludes selection marks and uncommitted drawing preview", async ({ page }, testInfo) => {
  await open(page, "floor-plan-designer");
  await expect(page.locator(".floor-plan-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("list", { name: "Objects in this plan" }).getByRole("button", { name: "Bed", exact: true }).click();
  await expect(page.locator(".floor-plan-furniture.is-selected")).toHaveCount(1);
  await page.getByRole("button", { name: "Draw connected walls" }).click();
  const drawing = page.locator("svg.floor-plan-drawing");
  const bounds = await drawing.boundingBox();
  await drawing.click({ position: { x: bounds!.width / 2, y: bounds!.height / 2 } });
  await expect(page.locator("[data-floor-plan-preview]")).toHaveCount(1);
  const svg = (await downloaded(page, "Export SVG plan")).bytes.toString();
  expect(svg).toContain("floor-plan-furniture");
  expect(svg).not.toContain("data-floor-plan-preview");
  expect(svg).not.toContain("is-selected");
  expect(svg).not.toContain('stroke="#2563eb"');
  await page.screenshot({ path: testInfo.outputPath("floor-plan-preview.png") });
});

test("Form Builder records untouched unchecked checkboxes as false in response CSV", async ({ page }) => {
  await open(page, "form-builder");
  await page.getByLabel("New field label").fill("Subscribe");
  await page.getByLabel("New field type").selectOption("checkbox");
  await page.getByRole("button", { name: "Add field" }).click();
  await page.locator(".form-builder-preview").getByLabel(/Full Name/).fill("Jay Example");
  await page.locator(".form-builder-preview").getByLabel(/Email Address/).fill("jay@example.test");
  await expect(page.locator(".form-builder-preview").getByLabel("Subscribe")).not.toBeChecked();
  await page.getByRole("button", { name: "Save response" }).click();
  await expect(page.getByText("1 local response(s)")).toBeVisible();
  const csv = (await downloaded(page, "Responses CSV")).bytes.toString();
  expect(csv).toContain('"Subscribe"');
  expect(csv).toContain('"Jay Example","jay@example.test","false"');
});

test("Form Builder warns about invalid minimum/maximum constraints before submission or export", async ({ page }) => {
  await open(page, "form-builder");
  const field = page.locator(".form-builder-field-edit").first();
  await field.getByLabel("Minimum length").fill("8");
  await field.getByLabel("Maximum length").fill("2");
  await expect(field.getByRole("alert")).toHaveText("Minimum must not exceed maximum.");
  await expect(page.getByRole("button", { name: "Save response" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Export form" })).toBeDisabled();
  await field.getByLabel("Maximum length").fill("12");
  await expect(field.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Export form" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Save response" })).toBeEnabled();
});

test("Website Builder mobile canvas inherits cleared width and preserves a deliberate equal grid count", async ({ page }, testInfo) => {
  await open(page, "website-builder");
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  const project = {
    id: "mobile-fixture", name: "Mobile grid", template: "blank", aiInstructions: "",
    tokens: { primary: "#2563eb", bg: "#ffffff", text: "#171717", font: "system-ui" },
    pages: [{ id: "home", name: "Home", slug: "index.html", nodes: [{ id: "grid", kind: "grid", style: { columns: 2, width: "280px" }, mobileStyle: { columns: 2, width: "150px" }, children: [{id:"first",kind:"heading",text:"First",style:{}},{id:"second",kind:"paragraph",text:"Second",style:{}}] }] }],
  };
  await page.locator('input[aria-label="Import Website Studio project"]').setInputFiles({ name: "mobile.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.getByText("Imported “Mobile grid” with 1 pages.")).toBeVisible();
  await page.getByRole("button", { name: "grid", exact: true }).click();
  await page.getByTitle("Mobile", { exact: true }).click();
  const grid = page.locator('.ws-site-frame .ws-node-wrap > div[style*="grid-template-columns"]');
  await expect(grid).toHaveCSS("width", "150px");
  expect(await grid.evaluate(el => (el as HTMLElement).style.gridTemplateColumns)).toContain("repeat(2,");
  await page.getByText("Mobile overrides", { exact: true }).click();
  await page.locator(".ws-inspector details").getByLabel("Width").fill("");
  await expect(grid).toHaveCSS("width", "280px");
  const archive = unzipSync((await downloaded(page, "Export site")).bytes);
  expect(strFromU8(archive["index.html"]!)).toContain("grid-template-columns:repeat(2,minmax(0,1fr))!important");
  await page.screenshot({ path: testInfo.outputPath("website-mobile-inheritance.png") });
});

test("Website Builder duplicates a complete page with a unique output path and editable IDs", async ({ page }) => {
  await open(page, "website-builder");
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  const original = JSON.parse((await downloaded(page, "Export project")).bytes.toString()).project.pages[0];
  await page.getByRole("button", { name: "Duplicate page" }).click();
  await expect(page.getByLabel("Current page").locator("option:checked")).toHaveText(`${original.name} copy`);
  const exported = JSON.parse((await downloaded(page, "Export project")).bytes.toString()).project.pages;
  const copy = exported.at(-1);
  expect(copy.id).not.toBe(original.id);
  expect(copy.slug).not.toBe(original.slug);
  expect(copy.nodes[0].children[0].id).not.toBe(original.nodes[0].children[0].id);
  expect(copy.nodes[0].children[0].text).toBe(original.nodes[0].children[0].text);
  const archive = unzipSync((await downloaded(page, "Export site")).bytes);
  expect(strFromU8(archive[copy.slug])).toContain(original.nodes[0].children[0].text);
  expect(archive[original.slug]).toBeDefined();
  await page.getByTitle("Undo", { exact: true }).click();
  await expect(page.getByLabel("Current page").locator("option", { hasText: `${original.name} copy` })).toHaveCount(0);
});
