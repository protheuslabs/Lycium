import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("Notebook Studio runs a scientific Python notebook and keeps outputs through import/export", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chrome", "The runtime download and execution test runs once on desktop Chromium.");
  test.setTimeout(240_000);

  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/utilities/notebook-studio");
  await expect(page.locator(".notebook-studio")).toBeVisible();
  await expect(page.getByLabel("Notebook title")).toHaveValue("Scientific data analysis");
  await expect(page.locator(".notebook-markdown-preview .katex").first()).toBeVisible();
  expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('input[type="file"][accept*=".csv"]').setInputFiles({
    name: "sample.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("compound,mass\nwater,18.015\ncarbon dioxide,44.01\n"),
  });
  await expect(page.getByRole("button", { name: "Remove sample.csv" })).toBeVisible();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  const csvCell = page.locator(".notebook-cell").nth(4);
  await csvCell.locator(".cm-content").fill('uploaded = pd.read_csv("data/sample.csv")\nuploaded');
  await page.getByRole("button", { name: "Run all", exact: true }).click();
  const sandbox = page.locator('iframe[title="Isolated notebook code execution"]');
  await expect(sandbox).toHaveAttribute("sandbox", "allow-scripts");
  await page.waitForFunction(() => Boolean(document.querySelector(".notebook-output-table, .notebook-output-error")), undefined, { timeout: 120_000 });
  if (await page.locator(".notebook-output-error").count()) {
    throw new Error(`Python kernel error: ${await page.locator(".notebook-output-error").first().innerText()}`);
  }
  await expect(page.getByRole("img", { name: "Notebook-generated plot" })).toBeVisible({ timeout: 180_000 });
  await expect(page.locator(".notebook-cell").nth(2).locator(".notebook-output-table tbody tr")).toHaveCount(8);
  await expect(csvCell.locator(".notebook-output-table tbody tr")).toHaveCount(2);
  await expect(page.locator(".notebook-execution-count").nth(0)).toHaveText("[1]");
  await expect(page.locator(".notebook-execution-count").nth(1)).toHaveText("[2]");
  await expect(page.locator(".notebook-execution-count").nth(2)).toHaveText("[3]");
  await expect(page.locator(".notebook-save-state")).toContainText("Saved", { timeout: 10_000 });

  await page.reload();
  await expect(page.getByLabel("Notebook title")).toHaveValue("Scientific data analysis");
  await expect(page.locator(".notebook-cell").nth(2).getByRole("region", { name: "DataFrame output" })).toBeVisible();
  await expect(page.locator(".notebook-cell").nth(4).getByRole("region", { name: "DataFrame output" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Notebook-generated plot" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove sample.csv" })).toBeVisible();

  await page.getByRole("button", { name: "Code", exact: true }).click();
  const resultCell = page.locator(".notebook-cell").nth(5);
  await resultCell.locator(".cm-content").fill("2 + 2");
  await resultCell.getByRole("button", { name: "Run cell 6" }).click();
  await expect(resultCell.locator(".notebook-output-text")).toContainText("4");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export .ipynb" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.ipynb$/);
  const exportedPath = await download.path();
  expect(exportedPath).toBeTruthy();
  const exportedNotebook = JSON.parse(await readFile(exportedPath!, "utf8")) as {
    nbformat?: number;
    nbformat_minor?: number;
    cells?: Array<{ cell_type?: string; execution_count?: number | null; outputs?: Array<{ output_type?: string; data?: Record<string, unknown> }> }>;
  };
  expect(exportedNotebook.nbformat).toBe(4);
  expect(exportedNotebook.nbformat_minor).toBeGreaterThanOrEqual(5);
  expect(exportedNotebook.cells?.some(cell => cell.cell_type === "markdown")).toBe(true);
  expect(exportedNotebook.cells?.some(cell => cell.cell_type === "code" && typeof cell.execution_count === "number" && cell.execution_count > 0 && cell.outputs?.some(output => output.output_type === "execute_result" && output.data?.["text/plain"] === "4"))).toBe(true);
  await page.locator('input[accept*=".ipynb"]').setInputFiles(exportedPath!);
  await expect(page.getByRole("status").filter({ hasText: "Notebook imported as a new document" })).toBeVisible();
  await expect(page.locator(".notebook-tab")).toHaveCount(2);
  await expect(page.locator(".notebook-cell").nth(5).locator(".notebook-output-text")).toContainText("4");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByLabel("Notebook title")).toHaveValue("Untitled notebook");
  await expect(page.locator(".notebook-tab")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Remove sample.csv" })).toHaveCount(0);

  await page.getByRole("button", { name: "Code", exact: true }).click();
  const errorCell = page.locator(".notebook-cell").last();
  await errorCell.locator(".cm-content").fill('raise ValueError("expected notebook error")');
  await errorCell.locator(".notebook-cell-run").click();
  await expect(errorCell.locator(".notebook-output-error strong")).toContainText("ValueError: expected notebook error");

  await page.getByRole("button", { name: "Code", exact: true }).click();
  const loopCell = page.locator(".notebook-cell").last();
  await loopCell.locator(".cm-content").fill("while True:\n    pass");
  const kernelFrame = page.locator('iframe[title="Isolated notebook code execution"]');
  const previousFrame = await kernelFrame.getAttribute("srcdoc");
  await loopCell.locator(".notebook-cell-run").click();
  const interrupt = page.getByRole("button", { name: "Interrupt" });
  await expect(interrupt).toBeVisible();
  await interrupt.click();
  await expect.poll(() => kernelFrame.getAttribute("srcdoc"), { timeout: 10_000 }).not.toBe(previousFrame);
  await expect(interrupt).toBeHidden();
  // The runtime is intentionally lazy-loaded again after interrupting, so the
  // replacement kernel should be idle until its next cell is run.
  await expect(page.locator(".notebook-kernel-name")).toHaveText("Python 3 · Not started", { timeout: 10_000 });
  await page.getByRole("button", { name: "Code", exact: true }).click();
  const recoveryCell = page.locator(".notebook-cell").last();
  const recoveryCellId = await recoveryCell.getAttribute("data-notebook-cell");
  expect(recoveryCellId).toBeTruthy();
  await recoveryCell.locator(".cm-content").fill("2 + 2");
  await recoveryCell.locator(".notebook-cell-run").click();
  await expect(page.locator(`[data-notebook-cell="${recoveryCellId}"] .notebook-cell-output-region`)).toContainText("4", { timeout: 120_000 });
  await expect(page.locator(".notebook-kernel-name")).toHaveText("Python 3 · Ready", { timeout: 10_000 });
  expect(pageErrors).toEqual([]);
});

test("Notebook Studio is full-bleed and usable at desktop and mobile widths", async ({ page }, testInfo) => {
  await page.goto("/Lycium/utilities/notebook-studio");
  const workspace = page.locator(".notebook-studio");
  await expect(workspace).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`notebook-${testInfo.project.name}.png`), fullPage: false });
  const geometry = await workspace.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, width: rect.width, viewport: window.visualViewport?.width ?? document.documentElement.clientWidth };
  });
  expect(geometry.left).toBe(0);
  expect(geometry.width).toBe(geometry.viewport);
  expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  if (testInfo.project.name === "mobile-chrome") {
    await page.getByRole("button", { name: "Hide file browser" }).click();
    await expect(page.getByRole("button", { name: "Show file browser" })).toBeVisible();
    expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("all published Python starter notebooks execute in the browser kernel", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/Lycium/utilities/notebook-studio");

  const starters = [
    { id: "python", title: "Python fundamentals" },
    { id: "numpy", title: "NumPy arrays" },
    { id: "pandas", title: "Analyze a dataset with pandas" },
    { id: "matplotlib", title: "Visualize data with Matplotlib" },
    { id: "statistics", title: "Introductory statistics" },
    { id: "sympy", title: "Symbolic mathematics with SymPy" },
    { id: "numerical", title: "Numerical methods" },
  ];

  for (const starter of starters) {
    await page.getByLabel("New notebook template").selectOption(starter.id);
    await page.getByRole("button", { name: "New", exact: true }).click();
    await expect(page.getByLabel("Notebook title")).toHaveValue(starter.title);
    const runAll = page.getByRole("button", { name: "Run all", exact: true });
    await runAll.click();
    await expect(runAll).toBeDisabled();
    await expect(runAll).toBeEnabled({ timeout: 120_000 });
    expect(await page.locator(".notebook-output-error").count(), `${starter.title} should not produce an error`).toBe(0);
    const counts = await page.locator(".notebook-execution-count").allTextContents();
    expect(counts.length, `${starter.title} should have executable cells`).toBeGreaterThan(0);
    expect(counts.every(count => /^\[\d+\]$/.test(count)), `${starter.title} should execute every code cell`).toBe(true);
  }
});

test("Python variable inspector reads the live kernel", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chrome", "Run the Python download once on desktop.");
  test.setTimeout(150_000);
  await page.goto("/Lycium/utilities/notebook-studio");
  await page.getByLabel("New notebook template").selectOption("python");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page.getByRole("button", { name: "Run all", exact: true }).click();
  await expect(page.getByRole("button", { name: "Run all", exact: true })).toBeEnabled({ timeout: 120_000 });
  await expect(page.locator(".notebook-output-error")).toHaveCount(0);
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  await page.getByRole("button", { name: "Refresh variables" }).click();
  await expect(page.getByRole("button", { name: "numbers", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "numbers", exact: true }).click();
  await expect(page.locator(".notebook-variable-inspector")).toContainText("12");
});
