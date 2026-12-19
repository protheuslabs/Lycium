import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("network inspector captures resource loads without query secrets", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("https://assets.example.org/diagram.svg*", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"/>' }));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "index.html", content: '<img alt="Diagram" src="https://assets.example.org/diagram.svg?token=private-value">' });
    await api.invoke("run", {});
  });
  await expect(page.frameLocator(".cp-iframe").getByRole("img", { name: "Diagram" })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.getNetworkRequests())).toEqual(expect.arrayContaining([
    expect.objectContaining({ method: "RESOURCE", url: "https://assets.example.org/diagram.svg?%E2%80%A6", contentType: "img" }),
  ]));
});

test("network inspector handles URL objects and redacts query values", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("https://assets.example.org/data.json*", route => route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "index.html", content: '<script>fetch(new URL("https://assets.example.org/data.json?token=private-value")).then(r => r.json()).then(data => console.log(data.ok));</script>' });
    await api.invoke("run", {});
  });
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.getNetworkRequests()), { timeout: 60_000 }).toEqual(expect.arrayContaining([
    expect.objectContaining({ method: "GET", url: "https://assets.example.org/data.json?%E2%80%A6", status: 200 }),
  ]));
});
