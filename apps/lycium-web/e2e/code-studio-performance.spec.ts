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

test("measure warm edits and multiple explicit-run embeds", async ({ page }, testInfo) => {
  test.skip(process.env.LYCIUM_E2E_PERFORMANCE !== "1", "Performance measurement is opt-in.");
  test.setTimeout(180_000);
  await page.goto("/Lycium/utilities/code-playground");
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60_000 });
  const css = page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "CSS", exact: true }) }).locator(".cm-content");
  if (await page.getByRole("group", { name: "Editor tabs" }).isVisible()) await page.getByRole("group", { name: "Editor tabs" }).getByRole("button", { name: "CSS" }).click();
  const visibleCss = await css.count() ? css : page.locator('.cs-playground-editor[data-mobile-active="true"] .cm-content');
  const startedCss = Date.now();
  await visibleCss.fill("body { color: rgb(12, 34, 56) }");
  await expect(preview.locator("body")).toHaveCSS("color", "rgb(12, 34, 56)");
  const cssMs = Date.now() - startedCss;
  const tabs = page.getByRole("group", { name: "Editor tabs" });
  if (await tabs.isVisible()) await tabs.getByRole("button", { name: "JavaScript" }).click();
  const js = page.locator(".cs-playground-editor").filter({ has: page.getByRole("button", { name: "JavaScript", exact: true }) }).locator(".cm-content");
  const visibleJs = await js.count() ? js : page.locator('.cs-playground-editor[data-mobile-active="true"] .cm-content');
  const startedJs = Date.now();
  await visibleJs.fill('document.body.dataset.benchmark = "ready";');
  await expect(preview.locator("body")).toHaveAttribute("data-benchmark", "ready", { timeout: 60_000 });
  const jsMs = Date.now() - startedJs;
  const project = { id: "bench", name: "Benchmark", packages: [], files: [{ id: "html", name: "index.html", lang: "html", content: "<h1>Example</h1>" }] };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify({ version: 1, project }))).toString("base64");
  const url = `/Lycium/embed/code-studio?readonly=1#code=${encoded}`;
  const startedEmbed = Date.now();
  await page.goto(url);
  await expect(page.locator(".cm-content")).toBeVisible();
  const embedMs = Date.now() - startedEmbed;
  await page.evaluate(src => {
    for (let i = 0; i < 4; i++) {
      const frame = document.createElement("iframe");
      frame.title = `Benchmark example ${i}`;
      frame.src = src;
      document.body.append(frame);
    }
  }, url);
  const startedMultiple = Date.now();
  for (let i = 0; i < 4; i++) await expect(page.frameLocator(`iframe[title="Benchmark example ${i}"]`).locator(".cm-content")).toBeVisible({ timeout: 60_000 });
  const metrics = { production: process.env.LYCIUM_E2E_PRODUCTION === "1", cssMs, jsMs, embedMs,
    fourAdditionalEmbedsMs: Date.now() - startedMultiple,
    jsHeapBytes: await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null) };
  await testInfo.attach("code-studio-edit-and-embed-performance.json", { body: JSON.stringify(metrics, null, 2), contentType: "application/json" });
  console.log(testInfo.project.name, metrics);
});
