import { expect, test } from "@playwright/test";

const initialFocusState = {
  mode: "pomodoro",
  phase: "focus",
  running: false,
  anchor: 0,
  elapsed: 0,
  durations: { focus: 25, short: 5, long: 15 },
  cycleLength: 4,
  completedInCycle: 0,
  autoStartBreaks: false,
  autoStartFocus: false,
  theme: "Oxford",
  tasks: [],
  sessions: [],
  dailyGoal: 120,
  countdownMinutes: 25,
  sound: false,
  notifications: false,
};

test("Pomodoro standalone modes, theme, and timer state work across reload", async ({ page }) => {
  await page.addInitScript((focusState) => {
    localStorage.setItem("lycium-theme-mode", "dark");
    if (!localStorage.getItem("lycium-focus-state-v2")) localStorage.setItem("lycium-focus-state-v2", JSON.stringify(focusState));
  }, initialFocusState);

  await page.goto("/Lycium/utilities/pomodoro-timer");
  const app = page.getByRole("region", { name: "Focus timer" });
  await expect(app).toBeVisible();
  await expect(app.getByRole("timer")).toHaveAccessibleName("25:00 remaining");
  await page.screenshot({ path: `test-results/pomodoro-standalone-${page.viewportSize()?.width}.png`, fullPage: true });
  await app.getByRole("button", { name: "Appearance" }).click();
  await page.getByRole("region", { name: "Appearance" }).getByRole("button", { name: "Forest" }).click();
  await page.getByRole("button", { name: "Close panel" }).click();
  await expect(app).toHaveClass(/theme-forest/);

  await app.getByRole("button", { name: "Timer settings" }).click();
  await page.getByRole("group", { name: "Timer mode" }).getByRole("button", { name: "Flow", exact: true }).click();
  await page.getByRole("button", { name: "Close panel" }).click();
  await app.getByRole("button", { name: "Start focus" }).click();
  const timerControl = app.locator(".pomo-primary-btn");
  await expect(timerControl).toHaveText(/Pause/i);
  await timerControl.click();
  await expect(timerControl).toHaveText(/Start focus/i);

  const savedState = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-focus-state-v2") || "{}"));
  expect(savedState).toMatchObject({ mode: "flow", theme: "Forest", running: false });
  expect(savedState.sessions).toHaveLength(1);

  await page.reload();
  await expect(page.getByRole("region", { name: "Focus timer" }).getByRole("button", { name: "Pause" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Focus timer" })).toHaveClass(/theme-forest/);
  await expect(page.getByRole("region", { name: "Focus timer" }).getByRole("timer")).toHaveAccessibleName(/elapsed/);
});

test("Pomodoro immersive mode uses the viewport and restores its normal layout", async ({ page }) => {
  await page.addInitScript((focusState) => { localStorage.setItem("lycium-theme-mode", "dark"); localStorage.setItem("lycium-focus-state-v2", JSON.stringify(focusState)); }, initialFocusState);
  await page.goto("/Lycium/utilities/pomodoro-timer");
  const app = page.getByRole("region", { name: "Focus timer" });
  await app.getByRole("button", { name: "Enter immersive focus" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await expect(app.getByText("CURRENT TASK")).toBeVisible();
  await expect(app).toHaveClass(/is-immersive/);
  const sizes = await app.evaluate(node => ({ width: node.getBoundingClientRect().width, viewport: innerWidth }));
  expect(sizes.width).toBeGreaterThanOrEqual(sizes.viewport - 1);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await app.getByRole("button", { name: "Enter immersive focus" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await app.getByRole("button", { name: "Exit immersive focus" }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await expect(app.getByRole("button", { name: "Appearance" })).toBeVisible();
});

test("Pomodoro is searchable and usable inside Quick Tools", async ({ page }) => {
  await page.addInitScript((focusState) => {
    localStorage.setItem("lycium-theme-mode", "light");
    if (!localStorage.getItem("lycium-focus-state-v2")) localStorage.setItem("lycium-focus-state-v2", JSON.stringify(focusState));
  }, initialFocusState);

  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quickTools = page.getByRole("dialog", { name: "Quick Tools" });
  await quickTools.getByRole("textbox", { name: "Search utilities" }).fill("Pomodoro Timer");
  await quickTools.getByRole("button", { name: "Open Pomodoro Timer" }).click();
  const timer = page.getByRole("dialog", { name: "Pomodoro Timer" }).getByRole("region", { name: "Focus timer" });
  await expect(timer).toBeVisible();
  await timer.getByRole("button", { name: "Timer settings" }).click();
  await page.getByRole("group", { name: "Timer mode" }).getByRole("button", { name: "Countdown", exact: true }).click();
  await page.getByRole("button", { name: "Close panel" }).click();
  await timer.getByRole("button", { name: "Start focus" }).click();
  await expect(timer.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.screenshot({ path: `test-results/pomodoro-quick-tools-${page.viewportSize()?.width}.png`, fullPage: true });

  const box = await page.getByRole("dialog", { name: "Pomodoro Timer" }).boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
});
