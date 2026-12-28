import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  await page.addInitScript(theme => localStorage.setItem("lycium-theme-mode", theme), isMobile ? "dark" : "light");
});

test("reading and speaking presets change independent rates", async ({ page }) => {
  await page.goto("/Lycium/utilities/reading-time-estimator");
  const reading = page.getByRole("spinbutton", { name: "Reading rate (words/min)" });
  const speaking = page.getByRole("spinbutton", { name: "Speaking rate (words/min)" });
  await reading.fill("220");
  await speaking.fill("145");
  const publicSpeaking = page.getByRole("button", { name: /Public speaking/ });
  await expect(publicSpeaking).toHaveAttribute("aria-pressed", "false");
  await publicSpeaking.click();
  await expect(reading).toHaveValue("220");
  await expect(speaking).toHaveValue("130");
  await expect(publicSpeaking).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Careful study/ }).click();
  await expect(reading).toHaveValue("150");
  await expect(speaking).toHaveValue("130");
});

test("pasted script drives estimates without replacing the manual count", async ({ page }) => {
  await page.goto("/Lycium/utilities/reading-time-estimator");
  const wordCount = page.getByRole("spinbutton", { name: "Word count" });
  await wordCount.fill("40");
  const paste = page.getByRole("checkbox", { name: "Estimate from pasted text" });
  await paste.check();
  await expect(page.getByText("Enter a nonnegative whole number for word count.", { exact: false })).toBeVisible();
  await page.getByRole("textbox", { name: /Text to estimate/ }).fill("Three words here.");
  await expect(page.getByText("3 words · Pasted text is not saved.")).toBeVisible();
  await expect(page.getByText("0 min 1 sec", { exact: true })).toHaveCount(2);
  await paste.uncheck();
  await expect(wordCount).toHaveValue("40");
  await page.reload();
  await expect(paste).not.toBeChecked();
  await paste.check();
  await expect(page.getByRole("textbox", { name: /Text to estimate/ })).toHaveValue("");
});

test("Quick Tools supports the same pasted-text workflow", async ({ page }) => {
  await page.goto("/Lycium/catalog/");
  const trigger = page.getByRole("button", { name: "Quick Tools" });
  await expect.poll(async () => {
    // Seed the same local session shape used by the Auth tests; no service call.
    await page.evaluate(() => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId: "quick-tools-test-user", email: "learner@example.test",
        accessToken: "test-access", refreshToken: "test-refresh",
        expiresAt: Date.now() + 3_600_000,
      }));
      window.dispatchEvent(new Event("lycium:supabase-course-session-changed"));
    });
    return trigger.isVisible();
  }).toBe(true);
  await trigger.click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill("Reading and Speaking Time Estimator");
  await page.getByRole("button", { name: "Open Reading and Speaking Time Estimator", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Reading and Speaking Time Estimator" });
  await panel.getByRole("checkbox", { name: "Estimate from pasted text" }).check();
  await panel.getByRole("textbox", { name: /Text to estimate/ }).fill("Four words are here.");
  await expect(panel.getByText("4 words · Pasted text is not saved.")).toBeVisible();
});


test("unrepresentable durations show a specific error while the other estimate works", async ({ page }) => {
  await page.goto("/Lycium/utilities/reading-time-estimator");
  await page.getByRole("spinbutton", {name:"Reading rate (words/min)"}).fill("1e-320");
  await expect(page.getByText("The reading duration is outside the supported numeric range.")).toBeVisible();
  await expect(page.getByText("7 min 42 sec",{exact:true})).toBeVisible();
  await expect(page.getByText(/Infinity min|NaN sec/)).toHaveCount(0);
  await page.getByRole("spinbutton",{name:"Reading rate (words/min)"}).fill("220");
  await expect(page.getByText("4 min 33 sec",{exact:true})).toBeVisible();
  await expect(page.getByText("The reading duration is outside the supported numeric range.")).toHaveCount(0);
});
