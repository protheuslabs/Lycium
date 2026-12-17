import { expect, test } from "@playwright/test";

test("Library read aloud pauses, resumes and stops with device speech", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [];
    Object.assign(window, { speechCalls: calls });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [], addEventListener: () => {}, removeEventListener: () => {},
      speak: () => calls.push("speak"), pause: () => calls.push("pause"),
      resume: () => calls.push("resume"), cancel: () => calls.push("cancel"),
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
      constructor(public text: string) {}
    } });
  });
  await page.goto("/Lycium/library");
  await page.getByRole("button", { name: /Open details for General Chemistry/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Read in Lycium" }).click();
  await page.getByRole("button", { name: "Read aloud" }).click();
  await page.getByRole("button", { name: "Play audio" }).click();
  await page.getByRole("button", { name: "Pause audio" }).click();
  await page.getByRole("button", { name: "Resume audio" }).click();
  await page.getByRole("button", { name: "Stop audio" }).click();
  await expect(page.getByRole("button", { name: "Play audio" })).toBeEnabled();
  const calls = await page.evaluate(() => (window as unknown as { speechCalls: string[] }).speechCalls);
  expect(calls).toEqual(expect.arrayContaining(["speak", "pause", "resume", "cancel"]));
});
