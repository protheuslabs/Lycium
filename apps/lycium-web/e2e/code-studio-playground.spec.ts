import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

test("Playground edits, preserves CSS-only runtime state, switches modes and exports", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  await preview.getByRole("button", { name: "+", exact: true }).click();
  const css = page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "CSS", exact: true }) }).locator(".cm-content");
  await css.click();
  await css.press("ControlOrMeta+End");
  await css.pressSequentially("\nbody { color: rgb(12, 34, 56); }");
  await expect(preview.locator("body")).toHaveCSS("color", "rgb(12, 34, 56)");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "IDE", exact: true }).click();
  await expect(page.getByLabel("Workspace layout")).toBeVisible();
  await page.getByRole("button", { name: "Playground", exact: true }).click();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export build" }).click();
  const download = await downloadPromise;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(archive["src/index.html"]).toBeTruthy();
  const html = strFromU8(archive["dist/index.html"]);
  expect(html).not.toContain("lycium-playground");
  const dir = await mkdtemp(join(tmpdir(), "lycium-playground-"));
  const path = join(dir, "index.html");
  await writeFile(path, html);
  const standalone = await context.newPage();
  await standalone.goto(pathToFileURL(path).href);
  await expect(standalone.getByRole("heading", { name: "Counter" })).toBeVisible();
  await standalone.getByRole("button", { name: "+", exact: true }).click();
  await expect(standalone.getByText("1", { exact: true })).toBeVisible();
});

test("Playground compiles SCSS and reports invalid resources", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("CSS preprocessor").selectOption("scss");
  const css = page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "CSS", exact: true }) }).locator(".cm-content");
  await css.fill("$accent: #123456; .card { color: $accent; }");
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator(".card")).toHaveCSS("color", "rgb(18, 52, 86)", { timeout: 60_000 });
  await page.getByLabel("New resource URL").fill("http://example.com/test.js");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".cs-playground-settings [role=alert]")).toContainText("HTTPS");
});

test("Playground renders preprocessor templates and restores saved work", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  const frame = page.frameLocator('iframe[title="Code Studio Preview"]');
  for (const [template, text, color] of [
    ["SCSS mixins", "SCSS is working", "rgb(56, 92, 170)"],
    ["Less variables", "Less is working", "rgb(40, 108, 102)"],
  ]) {
    await page.getByRole("button", { name: "Templates", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(template) }).click();
    await expect(frame.getByText(text)).toHaveCSS("background-color", color, { timeout: 60_000 });
  }
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Markdown document/ }).click();
  await expect(frame.getByRole("heading", { name: "Markdown preview" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
  await expect(frame.getByRole("heading", { name: "Markdown preview" })).toBeVisible({ timeout: 60_000 });
});

test("Playground mobile tabs and results remain accessible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.getByRole("group", { name: "Editor tabs" })).toBeVisible();
  await page.getByRole("group", { name: "Editor tabs" }).getByRole("button", { name: "CSS" }).click();
  await expect(page.locator(".cs-playground-editor[data-mobile-active=true] .cm-content")).toBeVisible();
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  expect(await page.locator("body").evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(390);
});
