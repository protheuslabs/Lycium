import { expect, test } from "@playwright/test";

test("desktop resize separator exposes orientation and responds to keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "Resize handles are replaced by tabs on mobile.");
  await page.goto("/Lycium/utilities/code-playground");
  const handle = page.getByRole("separator", { name: "Resize editors and preview" });
  await expect(handle).toHaveAttribute("aria-orientation", "horizontal");
  await handle.focus();
  await handle.press("ArrowDown");
  await expect(handle).toHaveAttribute("aria-valuenow", "52");
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "20");
  await page.getByRole("combobox", { name: "Layout" }).selectOption("right");
  await expect(handle).toHaveAttribute("aria-orientation", "vertical");
  await handle.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "22");
});
