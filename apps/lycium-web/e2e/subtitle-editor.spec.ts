import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("Subtitle Editor imports, revises and downloads SubRip cues", async ({ page }) => {
  const srt = "1\n00:00:03,000 --> 00:00:05,000\nCafé demo\nSecond line\n";
  await page.goto("/Lycium/utilities/subtitle-editor", { waitUntil: "domcontentloaded" });
  const studio = page.getByRole("region", { name: "Subtitle Editor workspace" });
  await expect(studio.getByText("No cues yet.", { exact: false })).toBeVisible();
  const upload = studio.getByLabel("Import .SRT (adds cues)", { exact: true });
  await expect(upload).toBeEnabled();
  await upload.setInputFiles({ name: "sample.srt", mimeType: "application/x-subrip", buffer: Buffer.from(srt) });
  await expect(studio.getByRole("status")).toHaveText("Imported 1 cue.");
  await studio.getByRole("button", { name: "Edit cue 1" }).click();
  await expect(studio.getByLabel("Subtitle text")).toBeFocused();
  await studio.getByLabel("End time").fill("00:00:02,000");
  await studio.getByRole("button", { name: "Save cue" }).click();
  await expect(studio.getByRole("alert")).toContainText("End time must be later");
  await studio.getByLabel("End time").fill("00:00:06,500");
  await studio.getByLabel("Subtitle text").fill("Café revised\nSecond line");
  await studio.getByRole("button", { name: "Save cue" }).click();
  await expect(studio.getByRole("status")).toHaveText("Cue updated.");
  await upload.setInputFiles({ name: "bad.srt", mimeType: "application/x-subrip", buffer: Buffer.from("bad") });
  await expect(studio.getByRole("alert")).toContainText("Cue 1");
  await expect(studio.getByRole("list", { name: "Subtitle cues" }).getByRole("listitem")).toHaveCount(1);
  const [file] = await Promise.all([page.waitForEvent("download"), studio.getByRole("button", { name: "Download .SRT" }).click()]);
  expect(file.suggestedFilename()).toBe("subtitles.srt");
  expect(await readFile((await file.path())!, "utf8")).toBe(srt.replace("05,000", "06,500").replace("Café demo", "Café revised"));
  expect(await studio.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
});
