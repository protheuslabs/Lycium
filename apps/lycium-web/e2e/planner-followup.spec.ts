import { expect, test } from "@playwright/test";

test("packing item edits preserve packed state", async ({ page }) => {
  await page.goto("/Lycium/utilities/packing-list", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Packing item").fill("Charger");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Mark Charger packed" }).click();
  await page.getByRole("button", { name: "Edit Charger" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Item name").fill("Laptop charger");
  await form.getByRole("button", { name: "Save item" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Mark Laptop charger not packed" })).toHaveAttribute("aria-pressed", "true");
});

test("screen time edits update totals", async ({ page }) => {
  await page.goto("/Lycium/utilities/screen-time-journal", { waitUntil: "domcontentloaded" });
  await page.getByLabel("App or site", { exact: true }).fill("Reader");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.getByRole("button", { name: "Edit Reader entry" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Minutes").fill("75");
  await form.getByLabel("Category").selectOption("Study/Work");
  await form.getByRole("button", { name: "Save entry" }).click();
  await expect(page.locator(".screen-time-total")).toHaveText("1h 15m");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(/Study\/Work ·/)).toBeVisible();
});

test("sleep estimates filter by duration and show day", async ({ page }) => {
  await page.goto("/Lycium/utilities/sleep-planner", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Minimum estimated duration").selectOption("8");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(1);
  await expect(page.locator(".sleep-cycle-card")).toContainText("Previous day");
  await page.getByRole("button", { name: "I am going to bed at" }).click();
  await expect(page.locator(".sleep-cycle-card")).toContainText("Same day");
});

test('screen time uses the browser calendar after a static build', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(Date.now() + 48 * 60 * 60 * 1000));
  await page.goto('/Lycium/utilities/screen-time-journal', {
    waitUntil: 'domcontentloaded',
  });
  await page
    .locator('.utility-page-workspace[data-utility-ready="true"]')
    .waitFor();
  const { today, tomorrow } = await page.evaluate(() => {
    const format = (date: Date) =>
      [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, '0'))
        .join('-');
    const now = new Date();
    const next = new Date(now);
    next.setDate(next.getDate() + 1);
    return { today: format(now), tomorrow: format(next) };
  });
  const date = page.locator('.screen-time-form').getByLabel('Usage date');
  await expect(date).toHaveValue(today);
  await expect(date).toHaveAttribute('max', today);
  await page
    .getByLabel('App or site', { exact: true })
    .fill('Hydration reader');
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.locator('.screen-time-row')).toHaveCount(1);
  await expect(page.locator('.screen-time-row')).toContainText(today);
  await date.fill(tomorrow);
  await page.getByLabel('App or site', { exact: true }).fill('Future reader');
  await expect(
    page.getByRole('button', { name: 'Log', exact: true }),
  ).toBeDisabled();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.screen-time-row')).toHaveCount(1);
  await expect(page.locator('.screen-time-row')).toContainText(
    'Hydration reader',
  );
});
