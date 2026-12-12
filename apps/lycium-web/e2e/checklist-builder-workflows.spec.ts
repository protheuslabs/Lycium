import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  await page.addInitScript(theme => localStorage.setItem("lycium-theme-mode", theme), isMobile ? "dark" : "light");
});

test("adding a template retains existing checked items through reload", async ({ page }) => {
  await page.goto("/Lycium/utilities/checklist-builder");
  await page.getByRole("textbox", { name: "New checklist item" }).fill("Pick up notes");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const toggle = page.getByRole("button", { name: "Toggle Pick up notes" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Add template: Exam Prep" }).click();
  await expect(page.getByText("1 / 5 completed")).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Toggle Review syllabus topics" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Uncheck all" }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});
