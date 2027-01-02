import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("Markdown table imports spreadsheet data and preserves quoted cell content", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/markdown-table");
  await page.getByText("Paste spreadsheet or CSV data", {exact:true}).click();
  const source = page.getByLabel("Paste data (first row is headers)");
  await page.getByLabel("Separator").selectOption(",");
  await source.fill('Name,Note\nAda,"a|b\nsecond"');
  await page.getByRole("button",{name:"Replace table"}).click();
  await expect(page.getByLabel("Header 1",{exact:true})).toHaveValue("Name");
  await expect(page.getByLabel("Row 1 Col 2")).toHaveValue("a|b\nsecond");
  const output = page.getByLabel("Markdown table output");
  await expect(output).toHaveValue("| Name | Note |\n| :--- | :--- |\n| Ada | a\\|b<br>second |");
  await source.fill("Name,Note\nAda,1,2");
  await page.getByRole("button",{name:"Replace table"}).click();
  await expect(page.getByText("Each row must contain the same number of columns as the header.")).toBeVisible();
  await expect(output).toHaveValue("| Name | Note |\n| :--- | :--- |\n| Ada | a\\|b<br>second |");
});

test("Markdown table recovers removed columns and transpositions with alignment", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/markdown-table");
  const output = page.getByLabel("Markdown table output");
  await page.getByLabel("Column 3 alignment").selectOption("center");
  const baseline = await output.inputValue();
  await page.getByRole("button",{name:"Remove last column"}).click();
  await expect(page.getByLabel("Header 3",{exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Undo table change"}).click();
  await expect(output).toHaveValue(baseline);
  await page.getByRole("button",{name:"Transpose",exact:true}).click();
  await expect(page.getByLabel("Header 2",{exact:true})).toHaveValue("Value A");
  await page.getByRole("button",{name:"Undo table change"}).click();
  await expect(output).toHaveValue(baseline);
  await expect(page.getByLabel("Column 3 alignment")).toHaveValue("center");
});

test("Markdown Editor restores prior content and filename after accidental import", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/markdown-editor");
  const file = page.locator(".markdown-editor input[type=file]");
  await file.setInputFiles({name:"original.md",mimeType:"text/markdown",buffer:Buffer.from("# Original")});
  await expect(page.getByLabel("Markdown input")).toHaveValue("# Original");
  await page.getByLabel("Markdown input").fill("# Original draft");
  await file.setInputFiles({name:"replacement.md",mimeType:"text/markdown",buffer:Buffer.from("# Replacement")});
  await expect(page.getByLabel("Markdown input")).toHaveValue("# Replacement");
  await page.getByRole("button",{name:"Undo import"}).click();
  await expect(page.getByLabel("Markdown input")).toHaveValue("# Original draft");
  const [download] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export .md"}).click()]);
  expect(download.suggestedFilename()).toBe("original.md");
  expect(await readFile((await download.path())!,"utf8")).toBe("# Original draft");
});

test("Writing clarity exposes removable filler even inside a passive phrase", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/writing-clarity");
  const input = page.getByLabel("Writing clarity input");
  await input.fill("The tests were really conducted. Then they were repeated.");
  await page.getByRole("button",{name:"Remove filler phrase: really"}).click();
  await expect(input).toHaveValue("The tests were conducted. Then they were repeated.");
  await expect(page.getByRole("button",{name:"Remove filler phrase: really"})).toHaveCount(0);
});

test("Writing clarity lists long sentence previews and clears them after revision", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/writing-clarity");
  const input = page.getByLabel("Writing clarity input");
  await input.fill("This sentence has thirty words because it intentionally describes a very detailed experiment in a single statement and allows the writer to review the length before they edit it.");
  await expect(page.getByText("Long sentence review",{exact:true})).toBeVisible();
  await expect(page.locator(".utility-list-card").filter({hasText:"Long sentence review"}).getByRole("listitem")).toContainText("This sentence has thirty words because it intentionally");
  await input.fill("This sentence is short.");
  await expect(page.getByText("Long sentence review",{exact:true})).toHaveCount(0);
});

test("Number Base reverses exact signed conversions and refuses invalid inputs", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/number-base-converter");
  await page.getByLabel("Whole number").fill("-9007199254740993");
  await expect(page.locator(".utility-chem-result output")).toHaveText("-20000000000001");
  await page.getByRole("button",{name:"Reverse conversion"}).click();
  await expect(page.getByLabel("From base")).toHaveValue("16");
  await expect(page.getByLabel("To base")).toHaveValue("10");
  await expect(page.getByLabel("Whole number")).toHaveValue("-20000000000001");
  await expect(page.locator(".utility-chem-result output")).toHaveText("-9007199254740993");
  await page.getByLabel("Whole number").fill("ZZ");
  await expect(page.getByRole("button",{name:"Reverse conversion"})).toBeDisabled();
});

test("LaTeX template replaces selected source without appending or erasing surrounding math", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/latex-equation-editor");
  const source = page.getByLabel("LaTeX source");
  await source.fill("1+x+2");
  await source.press("Home");
  await source.press("ArrowRight"); await source.press("ArrowRight");
  await source.press("Shift+ArrowRight");
  await page.getByLabel("LaTeX template category").selectOption("fractions");
  await page.getByRole("button",{name:"Insert Fraction template",exact:true}).click();
  await expect(source).toHaveValue("1+\\frac{a}{b}+2");
  await expect(source).toBeFocused();
});

test("Flashcards late file read does not replace a newer pasted import preview", async ({page}) => {
  await page.goto("/Lycium/tools/flashcards",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Import notes",exact:true}).click();
  const dialog = page.getByRole("dialog",{name:"Build a deck from your notes"});
  await page.evaluate(() => {
    File.prototype.text = () => new Promise(resolve => { (window as unknown as { finishCards: () => void }).finishCards = () => resolve("old,answer"); });
  });
  await dialog.getByLabel("Import deck file").setInputFiles({name:"old.csv",mimeType:"text/csv",buffer:Buffer.from("old,answer")});
  await dialog.getByLabel("Term and definition pairs").fill("new\tfresh");
  await dialog.getByRole("button",{name:"Preview cards"}).click();
  await expect(dialog.getByRole("cell",{name:"new",exact:true})).toBeVisible();
  await page.evaluate(async () => { (window as unknown as { finishCards: () => void }).finishCards(); await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))); });
  await expect(dialog.getByRole("cell",{name:"new",exact:true})).toBeVisible();
  await expect(dialog.getByRole("cell",{name:"old",exact:true})).toHaveCount(0);
});

test("Terminal Trainer executes echo redirection and quoted commands in virtual files", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/terminal-trainer");
  const input = page.getByLabel("Terminal command");
  await input.fill("echo 'hello > world' > practice.txt");
  await input.press("Enter");
  await input.fill("cat practice.txt");
  await input.press("Enter");
  await expect(page.getByRole("log").getByText("hello > world",{exact:true})).toBeVisible();
  await input.fill("echo 'hello again' | grep hello");
  await input.press("Enter");
  await expect(page.getByRole("log").getByText("hello again",{exact:true})).toBeVisible();
});
