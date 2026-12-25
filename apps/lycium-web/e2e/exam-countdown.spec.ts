import { expect, test } from "@playwright/test";

test("Exam Countdown persists multiple dates in standalone and Quick Tools", async ({ page }) => {
  // Both dates must pass the time input’s future-date constraint on every CI run.
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16);
  await page.addInitScript(() => { if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark"); });
  await page.goto("/Lycium/utilities/exam-countdown");
  const utility = page.locator(".exam-countdown");
  await expect(page.getByRole("heading", { name: "Exam Countdown" })).toBeVisible();
  await expect(utility).toContainText("No exams added yet");
  await utility.getByLabel("Exam name").fill("Chemistry final");
  await utility.getByLabel("Exam date and time").fill(inDays(28));
  await utility.getByRole("button", { name: "Add exam" }).click();
  await expect(utility).toContainText("Chemistry final");
  await expect(utility).toContainText("remaining");
  await utility.getByLabel("Exam name").fill("Physics midterm");
  await utility.getByLabel("Exam date and time").fill(inDays(7));
  await utility.getByRole("button", { name: "Add exam" }).click();
  await expect(utility.locator(".exam-countdown-card").first()).toContainText("Physics midterm");
  await expect.poll(() => utility.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/exam-countdown-dark-${page.viewportSize()?.width}.png`, fullPage: true });
  await page.reload();
  await expect(page.locator(".exam-countdown")).toContainText("Chemistry final");
  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quickTools = page.getByRole("dialog", { name: "Quick Tools" });
  await quickTools.getByRole("textbox", { name: "Search utilities" }).fill("Exam Countdown");
  await quickTools.getByRole("button", { name: "Open Exam Countdown" }).click();
  const popup = page.getByRole("dialog", { name: "Exam Countdown" });
  await expect(popup.locator(".exam-countdown")).toContainText("Physics midterm");
  const box = await popup.boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  await page.screenshot({ path: `test-results/exam-countdown-quick-tools-${page.viewportSize()?.width}.png`, fullPage: true });
  await page.goto("/Lycium/utilities/exam-countdown");
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".exam-countdown")).toContainText("Chemistry final");
  await page.screenshot({ path: `test-results/exam-countdown-light-${page.viewportSize()?.width}.png`, fullPage: true });
});

test.describe("local exam times", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("accepts an exam one hour ahead in the user's time zone", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-21T16:00:00Z"));
    await page.goto("/Lycium/utilities/exam-countdown");
    const utility = page.locator(".exam-countdown");
    await expect(utility).toHaveAttribute("aria-busy", "false");
    await utility.getByLabel("Exam name").fill("Morning exam");
    await utility.getByLabel("Exam date and time").fill("2026-12-21T09:00");
    await utility.getByRole("button", { name: "Add exam" }).click();
    await expect(utility.locator(".exam-countdown-card")).toContainText("Morning exam");
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem("lycium-exam-countdowns-v1") ?? "{}").exams?.[0]?.startsAt
    )).toBe("2026-12-21T17:00:00.000Z");
  });
});

test("Quick Tools remains within the viewport when stored exams grow after opening", async ({ page }) => {
  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools", exact: true }).click();
  await page.getByRole("button", { name: "Open Exam Countdown" }).click();
  const popup = page.getByRole("dialog", { name: "Exam Countdown" });
  await expect(popup).toContainText("No exams added yet");
  await page.evaluate(() => {
    const exams = Array.from({ length: 8 }, (_, i) => ({
      id: String(i), title: "Future exam " + i,
      startsAt: new Date(Date.now() + (i + 2) * 86400000).toISOString(), createdAt: Date.now(),
    }));
    const key = "lycium-exam-countdowns-v1";
    localStorage.setItem(key, JSON.stringify({ exams }));
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
  await expect(popup.locator(".exam-countdown-card")).toHaveCount(8);
  await expect.poll(async () => {
    const box = await popup.boundingBox();
    return box ? box.y + box.height : Infinity;
  }).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
});
