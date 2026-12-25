import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("meeting agenda clock times recalculate after reorder and remain in export", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/meeting-planner");
  await page.getByLabel("Meeting start time (optional)").fill("23:50");
  await expect(page.getByText("23:50 – 00:00 (+1d) ·", {exact:false})).toBeVisible();
  await page.getByRole("button", { name: "Move Review last week's action items down" }).click();
  await expect(page.getByText("23:50 – 00:15 (+1d) ·", {exact:false})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Meeting start time (optional)")).toHaveValue("23:50");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export Markdown"}).click();
  expect(await readFile(await (await downloaded).path()!, "utf8")).toContain("23:50 – 00:15 (+1d) · Practice problems walkthrough");
});

test("meeting follow-up checklist saves owner, date, status and edits", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/meeting-planner");
  await page.getByLabel("Action item", {exact:true}).fill("Share notes");
  await page.getByLabel("Owner (optional)").fill("Taylor");
  await page.getByLabel("Due date (optional)").fill("2026-12-28");
  await page.getByRole("button", {name:"Add action"}).click();
  await page.getByLabel("Share notes", {exact:true}).check();
  await page.getByRole("button", {name:"Edit action Share notes"}).click();
  await page.getByLabel("Owner (optional)").fill("Jordan");
  await page.getByRole("button", {name:"Save action"}).click();
  await page.reload();
  await expect(page.getByLabel("Share notes", {exact:true})).toBeChecked();
  await expect(page.getByText("Owner: Jordan")).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export Markdown"}).click();
  expect(await readFile(await (await downloaded).path()!, "utf8")).toContain("- [x] Share notes — Owner: Jordan · Due: 2026-12-28");
});

test("KPI maximums report unmet limits and support zero; snapshot matches shown metrics", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/kpi-dashboard");
  await page.getByLabel("KPI name").fill("Wait time");
  await page.getByLabel("Unit", {exact:true}).fill("min");
  await page.getByLabel("Current value", {exact:true}).fill("15");
  await page.getByLabel("Target", {exact:true}).fill("10");
  await page.getByRole("combobox", {name:"Goal direction", exact:true}).selectOption("decrease");
  await page.getByRole("button", {name:"Add KPI"}).click();
  const metric = page.getByRole("article", {name:"Wait time"});
  await expect(metric.getByText("67% · Goal not met")).toBeVisible();
  await expect(metric.getByText("5 min over limit")).toBeVisible();
  await metric.getByLabel("Update target").fill("0");
  await metric.getByLabel("Update current").fill("0");
  await expect(metric.getByText("100% · Goal met")).toBeVisible();
  await page.reload();
  await expect(metric.getByRole("combobox", {name:"Metric goal direction", exact:true})).toHaveValue("decrease");
  await expect(metric.getByText("100% · Goal met")).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export KPI CSV"}).click();
  expect(await readFile(await (await downloaded).path()!, "utf8")).toContain("Wait time,0,0,min,At most,100%,Met");
});

test("business canvas aligns offer, channels and financing in wide view without mobile overflow", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/business-model-canvas");
  await page.getByRole("textbox", {name:"Value Propositions", exact:true}).fill("Learning together");
  await page.getByRole("textbox", {name:"Cost Structure", exact:true}).fill("Room rental");
  const boxes = await page.locator(".business-canvas-blocks").evaluate(el => {
    const rect = (id:string) => {
      const r = el.querySelector(`[data-block="${id}"]`)!.getBoundingClientRect();
      return { x:r.x, y:r.y, right:r.right };
    };
    return { width:el.getBoundingClientRect().width, partners:rect("partners"), value:rect("value"), segments:rect("segments"), costs:rect("costs"), revenue:rect("revenue") };
  });
  if ((page.viewportSize()?.width ?? 0) >= 1200) expect(boxes.width).toBeGreaterThanOrEqual(760);
  if (boxes.width >= 760) {
    expect(boxes.value.x).toBeGreaterThan(boxes.partners.x);
    expect(boxes.value.x).toBeLessThan(boxes.segments.x);
    expect(boxes.costs.y).toBeGreaterThan(boxes.value.y);
    expect(boxes.revenue.y).toBe(boxes.costs.y);
  } else {
    expect(boxes.partners.right).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
    expect(boxes.value.y).toBeGreaterThan(boxes.partners.y);
  }
  await page.reload();
  await expect(page.getByRole("textbox", {name:"Value Propositions", exact:true})).toHaveValue("Learning together");
  await expect(page.getByRole("textbox", {name:"Cost Structure", exact:true})).toHaveValue("Room rental");
});

test("markdown formatting shortcuts retain the selection and render formatting", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/markdown-editor");
  const editor = page.getByLabel("Markdown input");
  await editor.fill("Key idea");
  await editor.evaluate((el:HTMLTextAreaElement) => el.setSelectionRange(0, 8));
  await editor.press("Control+b");
  await expect(editor).toHaveValue("**Key idea**");
  await expect.poll(() => editor.evaluate((el:HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe("Key idea");
  await editor.press("Control+i");
  await expect(editor).toHaveValue("***Key idea***");
  if (await page.getByRole("button", { name:"Preview", exact:true }).isVisible()) await page.getByRole("button", { name:"Preview", exact:true }).click();
  await expect(page.getByLabel("Markdown preview").locator("em")).toContainText("Key idea");
});
