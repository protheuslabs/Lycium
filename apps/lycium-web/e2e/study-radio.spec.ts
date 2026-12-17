import { expect, test } from "@playwright/test";

test("Study Radio controls, navigation persistence, and narration mute restoration work together", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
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
  await dock.getByRole("button", { name: "Play radio" }).click();
  await expect(dock.getByRole("button", { name: "Stop radio" })).toBeVisible();
  await dock.getByRole("slider", { name: "Radio volume" }).fill("0.35");
  await expect(dock.getByRole("slider", { name: "Radio volume" })).toHaveValue("0.35");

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
