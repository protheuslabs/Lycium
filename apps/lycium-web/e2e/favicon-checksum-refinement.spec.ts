import { expect, test } from "@playwright/test";

test("Favicon Generator previews shapes and exports SVG", async ({ page }) => {
  await page.goto("/Lycium/utilities/favicon-generator");
  await page.getByRole("button", { name: "circle", exact: true }).click();
  await expect(page.getByRole("button", { name: "circle", exact: true })).toHaveAttribute("aria-pressed", "true");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download scalable SVG" }).click();
  expect((await download).suggestedFilename()).toBe("favicon.svg");
});

test("File Checksum compares a supplied SHA-256 digest", async ({ page }) => {
  await page.goto("/Lycium/utilities/file-checksum");
  await page.getByLabel("Select file to hash").setInputFiles({ name: "hello.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("button", { name: "Copy SHA-256" })).toBeVisible();
  await page.getByRole("textbox", { name: "Expected SHA-256" }).fill("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  await expect(page.getByRole("status").filter({ hasText: "Digest matches" })).toBeVisible();
});

test("File Checksum loads its JSON digest manifest for verification", async ({ page }) => {
  await page.goto("/Lycium/utilities/file-checksum");
  await page.getByLabel("Select file to hash").setInputFiles({ name: "hello.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await page.getByLabel("Load checksum manifest").setInputFiles({
    name: "hello.txt.checksums.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ file: "hello.txt", sizeBytes: 5, hashes: { "SHA-256": "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824" } })),
  });
  await expect(page.getByText("Loaded SHA-256 from hello.txt.checksums.json.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Digest matches" })).toBeVisible();
});
