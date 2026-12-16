import { expect, test } from "@playwright/test";

test("Subtitle Editor imports, orders, and re-exports SRT cues", async ({ page }) => {
  await page.goto("/Lycium/utilities/subtitle-editor");
  await expect(page.getByRole("heading", { name: "Subtitle Editor" })).toBeVisible();
  const srt = "2\r\n00:00:05,000 --> 00:00:06,000\r\nLater cue\r\ncontinued\r\n\r\n1\r\n00:00:01,000 --> 00:00:02,000\r\nEarlier cue";
  await page.getByLabel("Import SRT file").setInputFiles({ name: "lesson.srt", mimeType: "application/x-subrip", buffer: Buffer.from(srt) });
  await expect(page.getByRole("status")).toContainText("Imported 2 cues");
  await expect(page.getByText("2 cues", { exact: true })).toBeVisible();
  const cueRows = page.locator(".subtitle-editor-cue");
  await expect(cueRows).toHaveCount(2);
  await expect(cueRows.nth(0)).toContainText("Earlier cue");
  await expect(cueRows.nth(1)).toContainText("Later cue\ncontinued");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .SRT" }).click();
  const result = await download;
  expect(result.suggestedFilename()).toBe("subtitles.srt");
});

test("Subtitle Editor reports malformed imported cue data and keeps the existing cues", async ({ page }) => {
  await page.goto("/Lycium/utilities/subtitle-editor");
  await page.getByLabel("Import SRT file").setInputFiles({ name: "broken.srt", mimeType: "text/plain", buffer: Buffer.from("not valid") });
  await expect(page.locator("p[role=alert]")).toContainText("Could not read SRT cue 1");
  await expect(page.locator(".subtitle-editor-cue")).toHaveCount(2);
});
