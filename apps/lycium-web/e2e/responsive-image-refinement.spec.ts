import { expect, test } from "@playwright/test";

test("Responsive Preview accepts a custom viewport and rejects unsafe schemes", async ({ page }) => {
  await page.goto("/Lycium/utilities/responsive-preview");
  await expect(page.getByRole("heading", { name: "Responsive Design Previewer" })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Viewport width" }).fill("320");
  await page.getByRole("spinbutton", { name: "Viewport height" }).fill("700");
  await expect(page.getByTitle("Responsive preview")).toHaveCSS("width", "320px");
  await page.getByRole("textbox", { name: "Preview URL" }).fill("javascript:alert(1)");
  await expect(page.getByRole("alert")).toContainText("HTTP(S)");
  await expect(page.getByTitle("Responsive preview")).toHaveCount(0);
});

test("Image Metadata previews dimensions and exports a metadata-free PNG", async ({ page }) => {
  await page.goto("/Lycium/utilities/image-metadata");
  await expect(page.getByRole("heading", { name: /Image Metadata/ })).toBeVisible();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/cT8AAAAASUVORK5CYII=", "base64");
  await page.getByLabel("Select image").setInputFiles({ name: "pixel.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("1 × 1 px")).toBeVisible();
  await expect(page.getByRole("img", { name: "Metadata-free preview" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Download Metadata-Free PNG/i })).toBeVisible();
});
