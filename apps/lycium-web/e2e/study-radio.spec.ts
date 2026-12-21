import { expect, test } from "@playwright/test";

test("Study Radio controls, navigation persistence, and narration mute restoration work together", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "dark");
    (window as Window & { __ambientSources?: number }).__ambientSources = 0;
    const createBufferSource = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const state = window as Window & { __ambientSources?: number };
      state.__ambientSources = (state.__ambientSources ?? 0) + 1;
      return createBufferSource.call(this);
    };
  });
  await page.route("https://embed.datamind.fm/**", (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><title>Test DataMind player</title><script>
      const state = { playing: false, muted: false, volume: 0.8 };
      const emit = () => parent.postMessage({ type: "dmfm:state", state: { ...state }, nowPlaying: { title: "Test study track" } }, "*");
      addEventListener("message", (event) => {
        if (event.data?.type !== "dmfm:command") return;
        const { command, value } = event.data;
        if (command === "play") state.playing = true;
        if (command === "stop") state.playing = false;
        if (command === "mute") state.muted = true;
        if (command === "unmute") state.muted = false;
        if (command === "setVolume") state.volume = value;
        emit();
      });
      emit();
    </script>`,
  }));

  await page.goto("/Lycium/utilities/study-radio");
  await page.getByRole("button", { name: "Play radio" }).click();
  const dock = page.getByRole("complementary", { name: "Study Radio" });
  await expect(dock.getByText("Test study track")).toBeVisible();
  await expect(dock.getByRole("button", { name: "Stop radio" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "LIVE RADIO" })).toBeVisible();
  await expect(page.locator(".study-radio-app").getByRole("button", { name: "Stop radio" })).toBeVisible();
  await page.locator(".study-radio-app").getByRole("slider", { name: "Radio volume" }).fill("0.35");
  await expect(dock.getByRole("slider", { name: "Radio volume" })).toHaveValue("0.35");
  await page.locator(".study-radio-app").getByRole("button", { name: "♡ Favorite" }).click();
  await expect(page.locator(".study-radio-app").getByRole("button", { name: "♥ Favorited" })).toHaveAttribute("aria-pressed", "true");

  const rain = page.locator(".sr-ambient-list").getByRole("slider").nth(0);
  await rain.fill("42");
  await expect(rain).toHaveValue("42");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium-ambient-levels") ?? "{}").Rain)).toBe(42);
  await expect.poll(() => page.evaluate(() => (window as Window & { __ambientSources?: number }).__ambientSources ?? 0)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => {
    const host = document.querySelector(".productivity-radio-dock iframe") as HTMLIFrameElement | null;
    return host !== null;
  })).toBe(true);

  await page.reload();
  await expect(page.locator(".study-radio-app").getByRole("button", { name: "♥ Favorited" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sr-ambient-list").getByRole("slider").nth(0)).toHaveValue("42");
  await page.locator(".study-radio-app").getByRole("button", { name: "Play radio" }).click();
  await expect(dock.getByText("Test study track")).toBeVisible();
  await dock.getByRole("button", { name: "Stop radio" }).click();
  await expect(page.locator(".study-radio-app").getByRole("button", { name: "Play radio" })).toBeVisible();
  await page.locator(".study-radio-app").getByRole("button", { name: "Play radio" }).click();
  await expect(dock.getByRole("button", { name: "Stop radio" })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Stop radio" })).toBeVisible();

  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } })));
  await expect(dock.getByRole("button", { name: "Unmute radio" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } })));
  await expect(dock.getByRole("button", { name: "Mute radio" })).toBeVisible();

  await dock.getByRole("button", { name: "Mute radio" }).click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } })));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } })));
  await expect(dock.getByRole("button", { name: "Unmute radio" })).toBeVisible();
  await page.screenshot({ path: `test-results/study-radio-${page.viewportSize()?.width ?? "desktop"}.png`, fullPage: true });

  if (await page.getByRole("button", { name: "Open navigation" }).isVisible()) await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Courses" }).click();
  await expect(page).toHaveURL(/\/Lycium\/catalog$/);
  await expect(dock.getByRole("button", { name: "Stop radio" })).toBeVisible();
  await expect(dock.getByText("Test study track")).toBeVisible();
  await dock.getByRole("button", { name: "Stop and close radio dock" }).click();
  await expect(dock).toHaveCount(0);
});
