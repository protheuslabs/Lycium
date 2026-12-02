import { expect, test } from "@playwright/test";

test("Slideshow uses the shared compact header on its library and editor", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the shared-header layout check once on desktop Chromium.");
  await page.goto("/Lycium/tools/slideshow");
  const header = page.locator(".tool-workspace-header");
  await expect(header.locator("h1")).toHaveText("Slideshow");
  await expect(header.locator(".tool-workspace-back")).toBeVisible();
  await expect(header.locator(".sandbox-file-menu--import summary")).toBeVisible();
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  await expect(header.getByRole("textbox", { name: "Presentation title" })).toHaveValue("Untitled presentation");
  await expect(header.getByRole("button", { name: "Present", exact: true })).toBeVisible();
  await expect(header.locator(".sandbox-file-menu--export summary")).toBeVisible();
  await expect.poll(async () => header.evaluate(node => Math.round(node.getBoundingClientRect().height))).toBe(44);
});

test("scientific workspaces retain the shared Lycium header", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Check shared tool chrome once on desktop Chromium.");
  const tools = [
    ["blackboard", "Blackboard"], ["atom", "Atom Studio"], ["molecule", "Molecule Studio"],
    ["reaction", "Reaction Studio"], ["graph", "Orvane"],
  ] as const;
  for (const [route, title] of tools) {
    await page.goto(`/Lycium/tools/${route}`);
    const header = page.locator(".tool-workspace-header");
    await expect(header.locator("h1")).toHaveText(title);
    await expect(header.locator(".tool-workspace-back")).toBeVisible();
  }
});
