import { expect, test } from "@playwright/test";

const toolsOnly = process.env.NEXT_PUBLIC_LYCIUM_RELEASE_PROFILE === "public-tools";

test("release navigation and landing match the active profile", async ({ page }) => {
  await page.goto("/Lycium/");
  const header = page.locator("header").first();
  await expect(header.getByRole("link", { name: "Lycium home" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Lycium home" })).toHaveAttribute("href", toolsOnly ? "/Lycium/tools" : "/Lycium");
  if (toolsOnly) {
    await expect(page.getByRole("heading", { name: /Powerful tools/ })).toBeVisible();
    await expect(header.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
    await expect(header.getByRole("button", { name: "Open navigation" })).toHaveCount(0);
  } else {
    const primary = header.getByRole("navigation", { name: "Primary navigation" });
    if (await primary.isVisible()) {
      await expect(primary.getByRole("link", { name: "Courses" })).toBeVisible();
    } else {
      await header.getByRole("button", { name: "Open navigation" }).click();
      await expect(page.getByRole("dialog").getByRole("link", { name: "Courses" })).toBeVisible();
    }
  }
});

test("disabled sections do not leak through search or direct entry", async ({ page }) => {
  await page.goto("/Lycium/tools");
  await page.getByRole("button", { name: "Open search" }).click();
  const search = page.getByRole("searchbox", { name: "Search courses, tools, and library" });
  await search.fill("chemistry");
  const tabs = page.getByRole("tablist", { name: "Search result categories" });
  if (toolsOnly) {
    await expect(tabs.getByRole("tab", { name: /Library/ })).toHaveCount(0);
    await expect(tabs.getByRole("tab", { name: /Courses/ })).toHaveCount(0);
    await page.goto("/Lycium/library");
    await expect(page.getByRole("heading", { name: "Library is unavailable" })).toBeVisible();
  } else {
    await expect(tabs.getByRole("tab", { name: /Library/ })).toBeVisible();
    await expect(tabs.getByRole("tab", { name: /Courses/ })).toBeVisible();
  }
});

test("standalone distribution does not disable native embeds", async ({ page }) => {
  const response = await page.goto("/Lycium/embed/atom-studio");
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("body")).not.toContainText("Application unavailable");
});
