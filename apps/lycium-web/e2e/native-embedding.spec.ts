import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

test("chrome-free Periodic Table embed preserves a logical viewport and accepts public configuration", async ({ page }, testInfo) => {
  await page.goto("/Lycium/embed/periodic-table/?element=Cl");
  await expect(page.locator(".lycium-embed-page")).toBeVisible();
  await expect(page.locator(".lycium-embed-page")).toHaveAttribute("data-embed-theme", "auto");
  await expect(page.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Chlorine, atomic number 17")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`periodic-table-embed-${testInfo.project.name}.png`) });
  const sodium = page.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Sodium, atomic number 11");
  await sodium.click();
  await expect(sodium).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("navigation", { name: "Periodic table views" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Courses|Tools|Library/ })).toHaveCount(0);
  const logicalSize = await page.locator(".lycium-proportional-viewport").evaluate(node => ({ width: node.getAttribute("data-logical-width"), height: node.getAttribute("data-logical-height") }));
  expect(logicalSize).toEqual({ width: "1440", height: "900" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Chlorine, atomic number 17")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test("a cross-origin public embed does not send learner state to its parent", async ({ page, baseURL }) => {
  const embedOrigin = new URL(baseURL!).origin;
  // Serve a real independent, cross-origin HTTP document rather than
  // intercepting the parent navigation or replacing a hydrating app document.
  // Install the listener before the child can announce readiness.
  const parent = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(`<!doctype html><html><head><title>Third-party embed fixture</title></head><body>
      <script>
        window.lyciumMessages = [];
        window.addEventListener("message", event => {
          const data = event.data;
          window.lyciumMessages.push(data);
          if (event.origin === ${JSON.stringify(embedOrigin)} && data?.type === "ready" && data.applicationId === "periodic-table") {
            event.source?.postMessage({ protocol: 1, type: "initialize", applicationId: "periodic-table", config: { selectedSymbols: ["Cl"] }, permissions: { allowInteraction: true, allowAssistance: true }, theme: "light" }, event.origin);
          }
        });
      </script>
      <iframe width="1100" height="760" title="Third-party Periodic Table" src="${embedOrigin}/Lycium/embed/periodic-table/"></iframe>
    </body></html>`);
  });
  await new Promise<void>((resolve, reject) => {
    parent.once("error", reject);
    parent.listen(0, "127.0.0.1", resolve);
  });
  try {
    const parentUrl = `http://127.0.0.1:${(parent.address() as AddressInfo).port}/third-party-embed-fixture`;
    expect(new URL(parentUrl).origin).not.toBe(embedOrigin);
    await page.goto(parentUrl);
    await expect(page.locator('iframe[title="Third-party Periodic Table"]')).toBeVisible();
    const externalFrame = page.frameLocator('iframe[title="Third-party Periodic Table"]');
    const sodium = externalFrame.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Sodium, atomic number 11");
    await expect(externalFrame.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Chlorine, atomic number 17")).toHaveAttribute("aria-pressed", "true");
    await expect(sodium).toBeVisible();
    await sodium.click();
    await expect(sodium).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as Window & { lyciumMessages: Array<{ type?: string }> }).lyciumMessages.some(message => message.type === "state"))).toBe(false);
  } finally {
    parent.closeAllConnections();
    await new Promise<void>(resolve => parent.close(() => resolve()));
  }
});

test("standalone Periodic Table and Atom Studio retain their native workspaces", async ({ page }, testInfo) => {
  await page.goto("/Lycium/tools/periodic-table");
  await expect(page.getByRole("grid", { name: "Periodic table of elements" })).toBeVisible();
  const chlorine = page.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Chlorine, atomic number 17");
  await chlorine.click();
  await expect(chlorine).toHaveAttribute("aria-pressed", "true");
  await page.locator(".periodic-table").screenshot({ path: testInfo.outputPath(`periodic-table-standalone-native-${testInfo.project.name}.png`) });
  await page.screenshot({ path: testInfo.outputPath(`periodic-table-standalone-${testInfo.project.name}.png`) });
  await page.goto("/Lycium/tools/atom");
  await expect(page.locator(".atom-studio")).toBeVisible();
  await expect(page.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await page.locator(".atom-studio").screenshot({ path: testInfo.outputPath(`atom-studio-standalone-native-${testInfo.project.name}.png`) });
  await page.screenshot({ path: testInfo.outputPath(`atom-studio-standalone-${testInfo.project.name}.png`) });
});

