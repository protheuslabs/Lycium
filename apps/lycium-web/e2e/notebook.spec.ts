import { expect, test } from "@playwright/test";
import { mockLocalUiApi } from "./fixtures/localUiApi";

test("Notebook finds and edits lesson notes, creates personal notes, and persists locally", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark");
    const key = "lycium-lesson-note-chemistry-demo-section-1";
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, "Existing lesson notes about atomic structure.");
      localStorage.setItem(`${key}:metadata`, JSON.stringify({ courseKey: "chemistry-demo", sectionKey: "section-1", courseTitle: "General Chemistry", sectionTitle: "Atomic Structure", format: "markdown" }));
    }
  });

  await page.goto("/Lycium/utilities/notebook");
  const notebook = page.locator(".lycium-notebook");
  await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();
  await expect(notebook.getByRole("button", { name: /Atomic Structure/ })).toBeVisible();
  await expect(notebook.getByLabel("Note contents")).toHaveValue("Existing lesson notes about atomic structure.");
  await notebook.getByLabel("Note contents").fill("Edited from Notebook; still linked to the course lesson.");
  await notebook.getByLabel("Note format").selectOption("cornell");
  await expect(notebook.getByText(/Separate key cues/)).toBeVisible();

  await notebook.getByRole("button", { name: "New note" }).click();
  await notebook.getByLabel("Note title").fill("Exam review");
  await notebook.getByLabel("Note format").selectOption("active-recall");
  await notebook.getByLabel("Note contents").fill("## Questions\n\nWhat is an isotope?");
  const saved = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("lycium-lesson-note-notebook-") && !key.endsWith(":metadata")).map(key => ({ key, value: localStorage.getItem(key), metadata: localStorage.getItem(`${key}:metadata`) })));
  expect(saved).toHaveLength(1);
  expect(saved[0].value).toContain("What is an isotope?");
  expect(saved[0].metadata).toContain("active-recall");

  await page.reload();
  await expect(page.locator(".lycium-notebook").getByRole("button", { name: /Exam review/ })).toBeVisible();
  await expect(page.locator(".lycium-notebook").getByLabel("Note contents")).toHaveValue("## Questions\n\nWhat is an isotope?");
  await expect.poll(() => page.locator(".lycium-notebook").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/notebook-dark-${page.viewportSize()?.width}.png`, fullPage: true });

  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quickTools = page.getByRole("dialog", { name: "Quick Tools" });
  await quickTools.getByRole("textbox", { name: "Search utilities" }).fill("Notebook");
  await quickTools.getByRole("button", { name: "Open Notebook" }).click();
  await expect(page.getByRole("dialog", { name: "Notebook" }).locator(".lycium-notebook")).toBeVisible();

  await page.goto("/Lycium/utilities/notebook");
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".lycium-notebook")).toBeVisible();
  await expect.poll(() => page.locator(".lycium-notebook").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/notebook-light-${page.viewportSize()?.width}.png`, fullPage: true });
});

test("Course Reader notes appear in Notebook with their course and lesson titles", async ({ page }) => {
  await mockLocalUiApi(page);
  await page.goto("/Lycium/");
  await page.evaluate(() => {
    localStorage.setItem("lycium-local-course-drafts", JSON.stringify([{
      key: "notebook-course", title: "Notebook Integration Course", source: "local", status: "published",
      data: { title: "Notebook Integration Course", metadata: { editPolicy: { editable: false } }, modules: [{ id: "module-1", title: "Module 1", sections: [{ id: "lesson-1", title: "A named lesson", content: [{ type: "text", value: "Lesson body for the notes integration check." }] }] }] },
    }]));
  });
  await page.goto("/Lycium/catalog");
  await page.getByRole("button", { name: "Open Notebook Integration Course", exact: true }).click();
  await page.getByRole("button", { name: "Start course", exact: true }).click();
  await page.getByText("Notes", { exact: true }).click();
  await page.getByRole("textbox", { name: "Lesson notes", exact: true }).fill("This note was written inside the course reader.");
  await page.goto("/Lycium/utilities/notebook");
  const notebook = page.locator(".lycium-notebook");
  await expect(notebook.getByRole("button", { name: /A named lesson/ })).toBeVisible();
  await expect(notebook.getByText("Notebook Integration Course", { exact: true })).toBeVisible();
  await expect(notebook.getByLabel("Note contents")).toHaveValue("This note was written inside the course reader.");
});
