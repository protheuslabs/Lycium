import { grantCodeStudioPermissions } from "./code-studio-permissions";
import { expect, test } from "@playwright/test";

test("publish Code Studio changes into a live Slideshow demonstration", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Exercise the full authoring flow once on desktop.");
  test.setTimeout(180_000);
  const typecheckWorkerResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/code-studio/typecheck-worker.js"));
  const standardLibraryResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/code-studio/typescript-libs.json"));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  expect((await typecheckWorkerResponse).status()).toBe(200);
  expect((await standardLibraryResponse).status()).toBe(200);

  await grantCodeStudioPermissions(page, ["read", "write", "export"]);
  await page.evaluate(async () => {
    const api = (window as Window & { lyciumCodeStudio?: { createLectureDemo: () => Promise<unknown> } }).lyciumCodeStudio;
    await api?.createLectureDemo();
  });
  await page.evaluate(() => {
    const api = (window as Window & { lyciumCodeStudio?: { getProject: () => { files: { name: string }[] } | null; proposeChanges: (changes: { path: string; content: string }[]) => unknown } }).lyciumCodeStudio;
    const file = api?.getProject()?.files.find((candidate) => candidate.name.endsWith(".html"));
    if (!file) throw new Error("The starter project has no HTML file.");
    api?.proposeChanges([
      { path: file.name, content: "<main><h1>Second demo state</h1><p>Changes are authored as versioned steps.</p></main>" },
      { path: "lecture-notes.md", content: `# Supporting notes\n${"Cross-tool artifact payload. ".repeat(2500)}` },
    ]);
  });
  await page.getByRole("button", { name: "Accept file" }).click();
  await page.locator(".cp-change-review-panel").getByRole("button", { name: "lecture-notes.md", exact: true }).click();
  await page.getByRole("button", { name: "Accept file" }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Save Snapshot" }).click();
  const createdDemo = await page.evaluate(async () => {
    const api = (window as Window & { lyciumCodeStudio?: { createLectureDemo: (projectId?: string, title?: string) => Promise<{ title: string; stages: number }> } }).lyciumCodeStudio;
    const result = await api?.createLectureDemo(undefined, "Code Studio lecture demo");
    if (!result || result.stages < 2) throw new Error("Expected at least two versioned code steps.");
    return result;
  });

  await page.goto("/Lycium/tools/slideshow", { waitUntil: "domcontentloaded" });
  const blankPresentation = page.getByRole("button", { name: "Blank presentation" });
  await expect(blankPresentation).toBeVisible();
  await page.waitForFunction(() => {
    const button = Array.from(document.querySelectorAll("button")).find((candidate) => candidate.textContent?.includes("Blank presentation"));
    return Boolean(button && Object.keys(button).some((key) => key.startsWith("__reactProps$")));
  });
  await blankPresentation.click();
  const codeDemoMenu = page.locator(".slideshow-insert-menu").filter({ hasText: "Code demo" });
  await expect(codeDemoMenu).toBeVisible();
  await codeDemoMenu.locator("summary").click();
  await page.getByRole("button", { name: "Refresh saved demos" }).click();
  await page.getByRole("button", { name: new RegExp(`${createdDemo.title} ·`) }).first().click();
  const demo = page.getByRole("region", { name: `Code Studio demonstration: ${createdDemo.title}` });
  await expect(demo).toBeVisible();
  const [studio] = await Promise.all([
    page.context().waitForEvent("page", { timeout: 20_000 }),
    demo.getByRole("link", { name: "Open authored step in Code Studio" }).click(),
  ]);
  await expect(studio.getByLabel("Select project").locator("option:checked")).toHaveText("Untitled Project - Step 1", { timeout: 60_000 });
  await studio.close();
  await expect(demo.locator(".code-demo-source pre")).not.toContainText("Second demo state");
  await demo.getByRole("button", { name: "Run demo preview" }).click();
  await expect(demo.locator(".code-demo-preview iframe").contentFrame().getByRole("heading", { name: "Counter" })).toBeVisible();
  await demo.getByRole("button", { name: "Experiment with source" }).click();
  await demo.getByRole("textbox", { name: "Experiment source" }).fill("é".repeat(1_100_000));
  await demo.getByRole("button", { name: "Run changes" }).click();
  await expect(demo.getByRole("status")).toContainText("source limit");
  await expect(demo.getByRole("textbox", { name: "Experiment source" })).toBeVisible();
  await demo.getByRole("button", { name: "Reset step" }).click();
  await expect(demo.locator(".code-demo-preview iframe").contentFrame().getByRole("heading", { name: "Counter" })).toBeVisible();
  await demo.getByRole("textbox", { name: "Experiment source" }).fill("<h1>Learner experiment</h1>");
  await demo.getByRole("button", { name: "Run changes" }).click();
  await expect(demo.locator(".code-demo-preview iframe").contentFrame().getByRole("heading", { name: "Learner experiment" })).toBeVisible();
  await demo.getByRole("button", { name: "Save work locally" }).click();
  await expect(demo.getByRole("status")).toContainText("Work saved");
  await demo.getByRole("button", { name: "Reset step" }).click();
  await demo.getByRole("button", { name: "Restore saved work" }).click();
  await expect(demo.getByRole("textbox", { name: "Experiment source" })).toHaveValue("<h1>Learner experiment</h1>");
  await expect(demo.locator(".code-demo-preview iframe").contentFrame().getByRole("heading", { name: "Learner experiment" })).toBeVisible();
  await demo.getByRole("button", { name: "View original source" }).click();
  await expect(demo.locator(".code-demo-source pre")).toContainText("Learner experiment");
  await demo.getByRole("button", { name: "Experiment with source" }).click();
  await demo.getByRole("button", { name: "Reset step" }).click();
  await expect(demo.getByRole("textbox", { name: "Experiment source" })).not.toHaveValue(/Learner experiment/);
  await expect(demo.locator(".code-demo-preview iframe").contentFrame().getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.getByText("Code demo", { exact: true }).click();
  await page.locator(".slideshow-slide").click({ position: { x: 20, y: 20 } });

  if (process.platform === "darwin" && (page.viewportSize()?.width ?? 1280) >= 900) {
    await expect(demo).toHaveScreenshot("code-studio-lecture-demo.png", { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.002, scale: "css" });
  }

  await page.getByRole("button", { name: "Instructional script" }).click();
  await page.getByRole("button", { name: "Enable sentence cues" }).click();
  await page.getByRole("button", { name: "Add narration sentence" }).click();
  await page.getByRole("button", { name: "Add narration sentence" }).click();
  const cueRows = page.locator(".slideshow-code-demo-cues");
  await cueRows.nth(0).getByRole("button", { name: "Step 1" }).click();
  await cueRows.nth(1).getByRole("button", { name: "Step 2" }).click();
  await page.getByRole("button", { name: "Present", exact: true }).click();
  const playback = page.getByRole("region", { name: "Presentation playback" });
  await expect(playback).toBeVisible();
  await expect(playback.getByRole("button", { name: "Next sentence" })).toBeEnabled();
  await playback.getByRole("button", { name: "Next sentence" }).click();
  await expect(playback.locator(".code-demo-source pre")).toContainText("Second demo state");
  await expect(playback.locator(".code-demo-preview iframe")).toHaveAttribute("sandbox", "allow-scripts");
  await expect(playback.frameLocator(".code-demo-preview iframe").getByRole("heading", { name: "Second demo state" })).toBeVisible();
  await playback.getByRole("button", { name: "Previous sentence" }).click();
  await expect(playback.frameLocator(".code-demo-preview iframe").getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(playback.getByRole("button", { name: "Experiment with source" })).toBeVisible();
  await playback.locator(".slideshow-present-close").click({ force: true });
});
