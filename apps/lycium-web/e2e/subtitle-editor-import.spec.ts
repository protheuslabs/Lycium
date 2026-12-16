import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const outOfOrder = "2\r\n00:00:05,000 --> 00:00:06,000\r\nLater cue\r\ncontinued\r\n\r\n1\r\n00:00:01,000 --> 00:00:02,000\r\nEarlier cue";

test("Subtitle Editor imports, orders, and re-exports SRT cues", async ({ page }) => {
  await page.goto("/Lycium/utilities/subtitle-editor");
  const studio = page.getByRole("region", { name: "Subtitle Editor workspace" });
  const upload = studio.getByLabel("Import .SRT (adds cues)", { exact: true });
  await upload.setInputFiles({ name: "lesson.srt", mimeType: "application/x-subrip", buffer: Buffer.from(outOfOrder) });
  await expect(studio.getByRole("status")).toHaveText("Imported 2 cues.");
  const rows = studio.getByRole("list", { name: "Subtitle cues" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Earlier cue");
  await expect(rows.nth(1)).toContainText("Later cue");
  const [download] = await Promise.all([page.waitForEvent("download"), studio.getByRole("button", { name: "Download .SRT" }).click()]);
  expect(download.suggestedFilename()).toBe("subtitles.srt");
  expect(await readFile((await download.path())!, "utf8")).toContain("1\n00:00:01,000 --> 00:00:02,000\nEarlier cue");
});

test("Subtitle Editor reports malformed imported cue data and keeps the existing cues", async ({ page }) => {
  await page.goto("/Lycium/utilities/subtitle-editor");
  const studio = page.getByRole("region", { name: "Subtitle Editor workspace" });
  const upload = studio.getByLabel("Import .SRT (adds cues)", { exact: true });
  await upload.setInputFiles({ name: "lesson.srt", mimeType: "application/x-subrip", buffer: Buffer.from(outOfOrder) });
  await expect(studio.getByRole("status")).toHaveText("Imported 2 cues.");
  await upload.setInputFiles({ name: "broken.srt", mimeType: "text/plain", buffer: Buffer.from("not valid") });
  await expect(studio.getByRole("alert")).toContainText("Cue 1");
  await expect(studio.getByRole("list", { name: "Subtitle cues" }).getByRole("listitem")).toHaveCount(2);
});
