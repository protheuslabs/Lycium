import { expect, test } from "@playwright/test";

test("Image Metadata accepts a dropped image and shows a local-cleaning summary", async ({ page }) => {
  await page.goto("/Lycium/utilities/image-metadata");
  await expect(page.getByRole("heading", { name: /Image Metadata/ })).toBeVisible();
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.fillStyle = "#3574b8";
    context.fillRect(0, 0, 2, 2);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((image) => image ? resolve(image) : reject(new Error("Could not create fixture")), "image/png"));
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], "portrait.png", { type: "image/png" }));
    document.querySelector(".image-metadata-dropzone")?.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  });
  await expect(page.getByText("portrait.png", { exact: true })).toBeVisible();
  await expect(page.getByText("2 × 2 px")).toBeVisible();
  await expect(page.getByText(/selected export contains no source-file metadata/)).toBeVisible();
  await expect(page.locator(".image-metadata-artwork")).toBeVisible();
  await expect(page.locator("body")).not.toHaveCSS("overflow-x", "scroll");
});

test("Image Metadata rejects animated GIF input rather than flattening it silently", async ({ page }) => {
  await page.goto("/Lycium/utilities/image-metadata");
  await page.getByLabel("Select image").setInputFiles({ name: "animation.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(page.locator("p[role=alert]")).toContainText("JPEG, PNG, or WebP");
});
