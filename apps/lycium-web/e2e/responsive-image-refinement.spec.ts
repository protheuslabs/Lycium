import { expect, test } from "@playwright/test";

test("Responsive Preview accepts a custom viewport and rejects unsafe schemes", async ({ page }) => {
  await page.goto("/Lycium/utilities/responsive-preview");
  await expect(page.getByRole("heading", { name: "Responsive Design Previewer" })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Viewport width" }).fill("320");
  await page.getByRole("spinbutton", { name: "Viewport height" }).fill("700");
  await expect(page.getByTitle("Responsive preview")).toHaveCSS("width", "320px");
  await page.getByRole("textbox", { name: "Preview URL" }).fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByText("Preview only supports HTTP(S)", { exact: false })).toBeVisible();
  await expect(page.getByTitle("Responsive preview")).not.toHaveAttribute("src", /javascript:/);
});

test("Image Metadata previews dimensions and exports a metadata-free PNG", async ({ page }) => {
  await page.goto("/Lycium/utilities/image-metadata");
  await expect(page.getByRole("heading", { name: /Image Metadata/ })).toBeVisible();
  const pngBase64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const png = Buffer.from(pngBase64, "base64");
  await page.getByLabel("Select image").setInputFiles({ name: "pixel.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("1 × 1 px")).toBeVisible();
  await expect(page.getByRole("img", { name: "Metadata-free preview" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download cleaned image" })).toBeVisible();
});
