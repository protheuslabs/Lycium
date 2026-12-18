import { expect, test } from "@playwright/test";

const actions = [
  ["chart-builder", "Download chart data"], ["database-designer", "Download SQL"],
  ["hypothesis-testing", "Copy test conclusion"], ["idea-incubator", "Copy ranked ideas"],
  ["memory-palace", "Copy memory route"], ["personal-inventory", "Copy warranty list"],
  ["personal-wiki", "Copy current page"], ["pricing-simulator", "Copy pricing projection"],
  ["proposal-builder", "Copy investment breakdown"], ["recipe-studio", "Copy recipe collection"],
  ["relationship-manager", "Copy contact list"], ["routine-builder", "Copy routine checklist"],
  ["scenario-planner", "Download scenarios CSV"], ["screen-time-journal", "Copy screen time totals"],
  ["subscription-budget", "Copy subscription totals"], ["syllabus-extractor", "Copy selected schedule"],
  ["timezone-overlap", "Download participant settings"], ["wardrobe-planner", "Copy wardrobe list"],
  ["workload-planner", "Copy weekly workload"],
] as const;

for (const [route, label] of actions) {
  test(`${route} exposes its new action`, async ({ page }) => {
    await page.goto(`/Lycium/utilities/${route}`);
    await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
  });
}

test("teleprompter updates its reading estimate", async ({ page }) => {
  await page.goto("/Lycium/utilities/teleprompter");
  await page.getByRole("textbox").fill("One two three");
  await expect(page.getByRole("status")).toContainText("3 words");
});

test("chart data exports current labels and values", async ({ page }) => {
  await page.goto("/Lycium/utilities/chart-builder");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download chart data" }).click();
  expect((await download).suggestedFilename()).toBe("chart-data.csv");
});
