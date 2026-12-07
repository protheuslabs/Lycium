import { expect, test } from "@playwright/test";

test("Task Manager lists, checklists, priorities, matrix, and local persistence", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark");
  });

  await page.goto("/Lycium/utilities/task-manager");
  const manager = page.locator(".study-task-manager");
  await expect(page.getByRole("heading", { name: "Task Manager" })).toBeVisible();
  await expect(manager).toBeVisible();
  await expect.poll(() => manager.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await manager.getByRole("textbox", { name: "New list name" }).fill("Chemistry");
  await manager.getByRole("button", { name: "Add list" }).click();
  await manager.getByRole("textbox", { name: "Task title" }).fill("Review periodic trends");
  await manager.getByLabel("Task due date").fill("2026-12-12");
  await manager.getByLabel("Task priority").selectOption("high");
  await manager.getByLabel("Urgent", { exact: true }).check();
  await manager.getByLabel("Important", { exact: true }).check();
  await manager.getByRole("button", { name: "Add task" }).click();

  const task = manager.locator(".study-task-card").filter({ hasText: "Review periodic trends" });
  await expect(task).toContainText("Chemistry");
  await expect(task).toContainText("high priority");
  await expect(task).toContainText("Dec 12");
  await task.getByText("Checklist", { exact: false }).click();
  await task.getByRole("textbox", { name: "Add checklist item to Review periodic trends" }).fill("Review ionization energy");
  await task.getByRole("button", { name: "Add checklist item to Review periodic trends" }).click();
  await expect(task.getByText("Review ionization energy")).toBeVisible();
  await task.getByLabel("Review ionization energy").check();

  await manager.getByRole("button", { name: "Eisenhower", exact: false }).click();
  await expect(manager.getByRole("region", { name: "Do first", exact: true })).toContainText("Review periodic trends");
  await page.screenshot({ path: `test-results/task-manager-matrix-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.reload();
  const restored = page.locator(".study-task-manager");
  const restoredTask = restored.locator(".study-task-card").filter({ hasText: "Review periodic trends" });
  await expect(restoredTask).toContainText("Review periodic trends");
  await restoredTask.getByText("Checklist", { exact: false }).click();
  await expect(restoredTask.getByText("Review ionization energy")).toBeVisible();
  await expect(restoredTask.getByLabel("Review ionization energy")).toBeChecked();

  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quickTools = page.getByRole("dialog", { name: "Quick Tools" });
  await quickTools.getByRole("textbox", { name: "Search utilities" }).fill("Task Manager");
  await quickTools.getByRole("button", { name: "Open Task Manager" }).click();
  const taskManagerPopup = page.getByRole("dialog", { name: "Task Manager" });
  const popupManager = taskManagerPopup.locator(".study-task-manager");
  await expect(popupManager).toBeVisible();
  await expect.poll(() => popupManager.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  const popupBox = await taskManagerPopup.boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(popupBox).not.toBeNull();
  expect(popupBox!.x).toBeGreaterThanOrEqual(0);
  expect(popupBox!.x + popupBox!.width).toBeLessThanOrEqual(viewport.width);
  expect(popupBox!.y + popupBox!.height).toBeLessThanOrEqual(viewport.height);
  await page.screenshot({ path: `test-results/task-manager-quick-tools-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.goto("/Lycium/utilities/task-manager");
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".study-task-manager")).toBeVisible();
  await expect.poll(() => page.locator(".study-task-manager").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/task-manager-light-${page.viewportSize()?.width}.png`, fullPage: true });
});
