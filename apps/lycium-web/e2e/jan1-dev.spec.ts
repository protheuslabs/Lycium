import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("JSON Studio formats exact JSON tokens and minifies without changing data", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/json-studio");
  const editor = page.getByRole("textbox", { name: "JSON editor" });
  const original = '{"id":9007199254740993,"id":1e400,"zero":-0}';
  await editor.fill(original);
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(editor).toHaveValue('{\n  "id": 9007199254740993,\n  "id": 1e400,\n  "zero": -0\n}');
  await page.getByRole("button", { name: "Minify", exact: true }).click();
  await expect(editor).toHaveValue(original);
});

test("JSON Studio never replaces a newer draft with a pending stale import", async ({ page }) => {
  await page.addInitScript(() => {
    const original = File.prototype.text;
    File.prototype.text = function() {
      if (this.name !== "slow.json") return original.call(this);
      return new Promise(resolve => {
        (window as unknown as { finishJsonImport: () => void }).finishJsonImport = () => resolve('{"old":true}');
      });
    };
  });
  await openUtility(page, "/Lycium/utilities/json-studio");
  const editor = page.getByRole("textbox", { name: "JSON editor" });
  await expect(editor).toBeEnabled();
  const picker = page.getByLabel("Import JSON file");
  await picker.setInputFiles({ name: "slow.json", mimeType: "application/json", buffer: Buffer.from('{"old":true}') });
  await expect(page.getByText("Reading JSON file…")).toBeVisible();
  await editor.fill('{"new":true}');
  await page.evaluate(async () => {
    (window as unknown as { finishJsonImport: () => void }).finishJsonImport();
    await new Promise(requestAnimationFrame);
  });
  await expect(editor).toHaveValue('{"new":true}');
  await expect(page.getByText("Loaded slow.json")).toHaveCount(0);
  await picker.setInputFiles({ name: "current.json", mimeType: "application/json", buffer: Buffer.from('{"loaded":true}') });
  await expect(editor).toHaveValue('{"loaded":true}');
});

test("Regex Tester advances Unicode empty matches without repeating a surrogate pair", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/regex-tester");
  await page.getByRole("button", { name: "u (unicode)", exact: true }).click();
  await page.getByRole("textbox", { name: "Regex pattern" }).fill("(?=.)|$");
  await page.getByRole("textbox", { name: "Regex test text" }).fill("😀a");
  await expect(page.locator("output")).toHaveText("3");
  const matches = page.locator(".utility-table-compact tbody tr");
  await expect(matches).toHaveCount(3);
  await expect(matches.nth(0)).toContainText("0..0");
  await expect(matches.nth(1)).toContainText("2..2");
  await expect(matches.nth(2)).toContainText("3..3");
});

test("Regex Tester distinguishes absent captures from participating empty captures", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/regex-tester");
  await page.getByRole("textbox", { name: "Regex pattern" }).fill("(?<absent>x)?(?<empty>y*)z");
  await page.getByRole("textbox", { name: "Regex test text" }).fill("z");
  await expect(page.getByText("(unmatched)", { exact: true })).toHaveCount(2);
  await expect(page.getByText("(empty)", { exact: true })).toHaveCount(2);
});

test("Password Generator clears stale output when no character sets remain", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/password-generator");
  const result = page.locator(".password-result-value");
  await expect(result).toHaveText(/\S{20}/);
  for (const name of ["Uppercase (A–Z)", "Lowercase (a–z)", "Numbers (0–9)", "Symbols (!@#$)"]) {
    await page.getByRole("checkbox", { name, exact: true }).uncheck();
  }
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("Select at least one character set");
  await expect(result).toHaveText("");
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Generate 5", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Numbers (0–9)", exact: true }).check();
  await expect(result).toHaveText(/^\d{20}$/);
});

test("Password Generator can conceal and reveal a generated batch without replacing it", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/password-generator");
  await expect(page.locator(".password-result-value")).toHaveText(/\S{20}/);
  await page.getByRole("button", { name: "Generate 5", exact: true }).click();
  const entries = page.locator(".password-batch-results .utility-list-row > span");
  await expect(entries).toHaveCount(5);
  const before = await entries.allTextContents();
  await page.getByRole("button", { name: "Hide batch", exact: true }).click();
  await expect(entries.first()).toHaveText(/^•{20}$/);
  await expect(entries.last()).toHaveText(/^•{20}$/);
  await page.getByRole("button", { name: "Show batch", exact: true }).click();
  await expect(entries).toHaveText(before);
});

test("File Checksum selects the named digest in a multi-file sidecar", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/file-checksum");
  const bytes = Buffer.from("local checksum sample");
  const digest = createHash("sha256").update(bytes).digest("hex");
  await page.getByLabel("Select file to hash").setInputFiles({ name: "sample.txt", mimeType: "text/plain", buffer: bytes });
  await expect(page.getByLabel("Expected SHA-256")).toBeVisible();
  const manifest = `${"a".repeat(64)}  unrelated.txt\n${digest} *sample.txt`;
  await page.getByLabel("Load checksum manifest").setInputFiles({ name: "SHA256SUMS.txt", mimeType: "text/plain", buffer: Buffer.from(manifest) });
  await expect(page.getByText("Digest matches", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Expected SHA-256")).toHaveValue(digest);
  await page.getByLabel("Load checksum manifest").setInputFiles({ name: "ambiguous.txt", mimeType: "text/plain", buffer: Buffer.from(manifest + `\n${"b".repeat(64)}  other/sample.txt`) });
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("Multiple checksum entries");
  await expect(page.getByText("Digest matches", { exact: true })).toHaveCount(0);
});

test("Favicon Generator fits two wide initials in the scalable icon", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/favicon-generator");
  await page.getByRole("textbox", { name: "Letter / Emoji" }).fill("WW");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download scalable SVG" }).click();
  const download = await pending;
  expect(await readFile((await download.path())!, "utf8")).toContain('font-size="24"');
  expect(await readFile((await download.path())!, "utf8")).toContain(">WW</text>");
});
