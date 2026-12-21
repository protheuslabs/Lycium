import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("queried assets execute in the browser build", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "message.txt", content: "Hello asset" });
    await api.invoke("write", { path: "tsconfig.json", content: '{"compilerOptions":{"baseUrl":".","paths":{"@/*":["*"]}}}' });
    await api.invoke("write", { path: "query.test.js", content:
      "import message from '@/message.txt?raw'; import url from '@/message.txt?url'; test('asset imports', () => { assert.equal(message, 'Hello asset'); assert.equal(decodeURIComponent(url.split(',')[1]), message); });" });
    return api.invoke("testReport", { path: "query.test.js" });
  });
  expect(report, JSON.stringify(report)).toMatchObject({ ok: true, value: { passed: 1, failed: 0 } });
});
