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
  await task.getByRole("checkbox", { name: "Review ionization energy", exact: true }).check();

  await manager.getByRole("button", { name: "Eisenhower", exact: false }).click();
  await expect(manager.getByRole("region", { name: "Do first", exact: true })).toContainText("Review periodic trends");
  await page.screenshot({ path: `test-results/task-manager-matrix-${page.viewportSize()?.width}.png`, fullPage: true });

  await manager.getByRole("button", { name: "Board", exact: false }).click();
  await expect(manager.getByRole("button", { name: "Board", exact: false })).toHaveAttribute("aria-pressed", "true");
  await manager.getByLabel("Task status").selectOption("all");
  await expect(manager.getByRole("region", { name: "To do" })).toContainText("Review periodic trends");
  await manager.getByLabel("Move Review periodic trends").selectOption("in-progress");
  await expect(manager.getByRole("region", { name: "In progress" })).toContainText("Review periodic trends");
  await manager.getByLabel("Move Review periodic trends").selectOption("done");
  await expect(manager.getByRole("region", { name: "Done" })).toContainText("Review periodic trends");
  await page.screenshot({ path: `test-results/task-manager-board-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.reload();
  const restored = page.locator(".study-task-manager");
  await restored.getByRole("button", { name: "Board", exact: false }).click();
  await expect(restored.getByRole("button", { name: "Board", exact: false })).toHaveAttribute("aria-pressed", "true");
  await expect(restored.getByRole("button", { name: "List", exact: true })).toHaveAttribute("aria-pressed", "false");
  await restored.getByLabel("Task status").selectOption("all");
  await expect(restored.getByRole("region", { name: "Done" })).toContainText("Review periodic trends");
  const restoredTask = restored.locator(".study-task-card").filter({ hasText: "Review periodic trends" });
  await expect(restoredTask).toContainText("Review periodic trends");
  await restoredTask.getByText("Checklist", { exact: false }).click();
  await expect(restoredTask.getByText("Review ionization energy")).toBeVisible();
  await expect(restoredTask.getByRole("checkbox", { name: "Review ionization energy", exact: true })).toBeChecked();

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

test("Task Manager migrates older tasks into the keyboard-accessible Kanban board", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-study-tasks-v1")) localStorage.setItem("lycium-study-tasks-v1", JSON.stringify({ lists: [{ id: "inbox", name: "Inbox" }], tasks: [{ id: "legacy-task", title: "Review notes", listId: "inbox", dueDate: "", priority: "medium", urgent: false, important: false, done: false, checklist: [], createdAt: 1 }] }));
  });
  await page.goto("/Lycium/utilities/task-manager");
  const manager = page.locator(".study-task-manager");
  await manager.getByRole("button", { name: "Board", exact: false }).click();
  await expect(manager.getByRole("button", { name: "Board", exact: false })).toHaveAttribute("aria-pressed", "true");
  await expect(manager.getByRole("region", { name: "To do" })).toContainText("Review notes");
  await manager.getByLabel("Move Review notes").selectOption("in-progress");
  await expect(manager.getByRole("region", { name: "In progress" })).toContainText("Review notes");
  await page.reload();
  await manager.getByRole("button", { name: "Board", exact: false }).click();
  await expect(manager.getByRole("button", { name: "Board", exact: false })).toHaveAttribute("aria-pressed", "true");
  await expect(manager.getByRole("button", { name: "List", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(manager.getByRole("region", { name: "In progress" })).toContainText("Review notes");
  const task = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-study-tasks-v1") || "{}").tasks[0]);
  expect(task.stage).toBe("in-progress");
  expect(task.done).toBe(false);
  await expect.poll(() => manager.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/task-manager-board-migration-${page.viewportSize()?.width}.png`, fullPage: true });
});
