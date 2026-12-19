import { test, expect } from "@playwright/test";

// Opt in against a production build with LYCIUM_E2E_PRODUCTION=1.
test("measure Code Studio editor and preview readiness", async ({ page }, testInfo) => {
  test.skip(process.env.LYCIUM_E2E_PERFORMANCE !== "1", "Performance measurement is opt-in.");
  test.setTimeout(120_000);
  const started = Date.now();
  await page.goto("/Lycium/utilities/code-playground");
  await expect(page.locator(".cm-content").first()).toBeVisible({ timeout: 60_000 });
  const editorMs = Date.now() - started;
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  const previewMs = Date.now() - started;
  const metrics = await page.evaluate(() => ({
    viewport: { width: innerWidth, height: innerHeight },
    navigation: performance.getEntriesByType("navigation").map(entry => ({ duration: entry.duration })),
    jsHeapBytes: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
  }));
  const report = JSON.stringify({ production: process.env.LYCIUM_E2E_PRODUCTION === "1", editorMs, previewMs, ...metrics }, null, 2);
  console.log(testInfo.project.name, report);
  await testInfo.attach("code-studio-performance.json", {
    body: report,
    contentType: "application/json",
  });
});
