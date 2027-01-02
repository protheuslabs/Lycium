import { expect, test } from "@playwright/test";

test("Form Builder waits to restore the saved form before exposing editing or export", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("jan2-form-seeded")) return;
    sessionStorage.setItem("jan2-form-seeded", "yes");
    localStorage.setItem("lycium-form-builder-v2", JSON.stringify({ title: "Saved survey", fields: [{ id: "team", label: "Team", type: "text", required: true }], submissions: [] }));
  });
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/_next/static/chunks/**", async route => {
    if (route.request().resourceType() === "script") await ready;
    await route.continue();
  });
  try {
    await page.goto("/Lycium/utilities/form-builder", { waitUntil: "commit" });
    await expect(page.getByRole("status").filter({ hasText: "Loading saved form" })).toBeVisible();
    await expect(page.getByLabel("Form title")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Export form" })).toHaveCount(0);
  } finally { release(); }
  await expect(page.getByLabel("Form title")).toHaveValue("Saved survey");
  await expect(page.locator(".form-builder-preview").getByLabel("Team *")).toBeVisible();
  await page.getByLabel("Form title").fill("Updated survey");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium-form-builder-v2") ?? "{}").title)).toBe("Updated survey");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Form title")).toHaveValue("Updated survey");
});
