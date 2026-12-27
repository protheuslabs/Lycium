import { expect, test } from "@playwright/test";

test("API Studio validates header types and copies raw response text", async ({ page }) => {
  const target = "https://example.com/api-check";
  let requests = 0;
  await page.route(target, async (route) => {
    requests += 1;
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: '{"value":  1}' });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (text: string) => { sessionStorage.setItem("copied-api-body", text); }
    } });
  });
  await page.goto("/Lycium/utilities/api-studio");
  await page.getByLabel("Request URL").fill(target);
  const headers = page.getByLabel("Headers (JSON)");
  await headers.fill('{"X-Test":{"nested":1}}');
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText('Header "X-Test" must have a string value.')).toBeVisible();
  expect(requests).toBe(0);
  await headers.fill("{}");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("200 OK")).toBeVisible();
  await page.getByRole("button", { name: "Copy raw body" }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copied-api-body"))).toBe('{"value":  1}');
  expect(requests).toBe(1);
});

test("Spreadsheet Studio name box jumps and Enter/Tab actually move editing focus", async ({ page }) => {
  await page.goto("/Lycium/utilities/spreadsheet-studio");
  await page.waitForFunction(() => Boolean(localStorage.getItem("lycium_spreadsheet_studio_v1")));
  const ref = page.getByRole("textbox", { name: "Cell reference" });
  await ref.fill("C4");
  await ref.press("Enter");
  const c4 = page.getByRole("textbox", { name: "C4, selected", exact: true });
  await expect(c4).toBeFocused();
  await c4.fill("first");
  await c4.press("Enter");
  const c5 = page.getByRole("textbox", { name: "C5, selected", exact: true });
  await expect(c5).toBeFocused();
  await c5.fill("second");
  await c5.press("Tab");
  await expect(page.getByRole("textbox", { name: "D5, selected", exact: true })).toBeFocused();
  await expect(page.getByRole("textbox", { name: "C4", exact: true })).toHaveValue("first");
  await expect(page.getByRole("textbox", { name: "C5", exact: true })).toHaveValue("second");
});

test("Notebook Studio structural undo belongs to the active document and preserves later cell edits", async ({ page }) => {
  await page.goto("/Lycium/utilities/notebook-studio");
  await expect(page.getByLabel("Notebook title")).toHaveValue("Scientific data analysis");
  const cells = page.locator(".notebook-cell");
  const originalCount = await cells.count();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(cells).toHaveCount(originalCount + 1);
  const editor = cells.nth(1).locator(".cm-content");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("edited after insertion");
  await expect(editor).toHaveText("edited after insertion");
  const undo = page.getByRole("button", { name: "Undo structural edit" });
  await undo.click();
  await expect(cells).toHaveCount(originalCount);
  await expect(cells.nth(1).locator(".cm-content")).toHaveText("edited after insertion");
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByLabel("Notebook title")).toHaveValue("Untitled notebook");
  await expect(undo).toBeDisabled();
  await page.getByRole("tab", { name: "Scientific data analysis" }).click();
  await expect(undo).toBeEnabled();
});

test("Database Studio custom SQL and closed query tabs cannot expose stale table actions", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/database-studio");
  await page.getByRole("button", { name: "New database" }).click();
  await page.getByLabel("New local PostgreSQL database").fill("Studio verification");
  await page.locator("form").getByRole("button", { name: "Create database" }).click();
  await expect(page.getByText("PostgreSQL is ready.", { exact: false })).toBeVisible({ timeout: 60_000 });
  const editor = page.locator(".database-studio-sql-editor .cm-content");
  const query = async (sql: string) => {
    await editor.click();
    await editor.press("ControlOrMeta+a");
    await page.keyboard.insertText(sql);
    await page.getByRole("button", { name: "Run", exact: true }).click();
  };
  await query("CREATE TABLE source (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO source VALUES (1, 'Ada'); CREATE TABLE target (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO target VALUES (1, 'Grace');");
  await expect(page.getByText(/completed in \d+ ms/)).toBeVisible();
  const expand = page.getByRole("button", { name: "Expand database explorer" });
  if (await expand.isVisible()) await expand.click();
  await page.getByRole("button", { name: "Open data from public.source" }).click();
  await expect(page.locator(".database-studio-results-grid")).toContainText("Ada");
  await expect(page.getByRole("button", { name: "Edit row 1" })).toBeVisible();
  await query("SELECT * FROM target;");
  await expect(page.locator(".database-studio-results-grid")).toContainText("Grace");
  await expect(page.getByRole("button", { name: "Edit row 1" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close source.sql" }).click();
  await expect(page.locator(".database-studio-results-grid")).toHaveCount(0);
});
