import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("academic planner rejects recurring series outside semester", async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-academic-planner-v1:selected-date", "2027-06-07");
    localStorage.setItem("lycium-academic-planner-v1",JSON.stringify({semesterStart:"2027-01-04",semesterEnd:"2027-05-31",events:[]}));
  });
  await openUtility(page,"/Lycium/utilities/academic-planner");
  await page.getByLabel("Event title").fill("Biology");
  await page.getByLabel("Event recurrence").selectOption("weekly");
  await page.getByRole("button",{name:"Add event"}).click();
  await expect(page.getByText("No recurring dates fall within the semester.")).toBeVisible();
  await expect(page.getByLabel("Event title")).toHaveValue("Biology");
});

test("clarity ignores punctuation and removes boundary filler without stray spaces", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/writing-clarity");
  const input = page.getByLabel("Writing clarity input");
  await input.fill("---\n...");
  await expect(page.getByText("0 words · 0 sentences (avg 0.0 w/s)")).toBeVisible();
  await input.fill("really useful really.");
  await page.getByRole("button",{name:"Remove filler phrase: really"}).first().click();
  await expect(input).toHaveValue("useful really.");
  await page.getByRole("button",{name:"Remove filler phrase: really"}).click();
  await expect(input).toHaveValue("useful.");
});

test("reference search includes stored DOI and container fields", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("lycium-reference-manager-v1",JSON.stringify({
    style:"APA",collections:[],references:[{id:"ref",authors:"Ada Lovelace",title:"Notes",year:"1843",publisher:"Memoirs",url:"https://example.org",tags:"",notes:"",createdAt:1,sourceType:"article-journal",doi:"10.1234/example",isbn:"",containerTitle:"Review of Computing",volume:"",issue:"",pages:"",collectionIds:[]}]
  })));
  await openUtility(page,"/Lycium/utilities/reference-manager");
  const search = page.getByPlaceholder("Search references");
  await search.fill("10.1234/example");
  await expect(page.getByRole("button",{name:/Notes Ada Lovelace/})).toBeVisible();
  await search.fill("Review of Computing");
  await expect(page.getByRole("button",{name:/Notes Ada Lovelace/})).toBeVisible();
});

test("custom task recurrence requires an explicit interval", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/task-manager");
  await page.getByLabel("Task title").fill("Review");
  await page.getByLabel("Task due date").fill("2027-01-01");
  await page.getByLabel("Task recurrence").selectOption("custom");
  const interval = page.getByLabel("Custom recurrence interval (days)");
  await interval.fill("");
  await page.getByRole("button",{name:"Add task"}).click();
  await expect(page.getByLabel("Task title")).toHaveValue("Review");
  await interval.fill("3");
  await page.getByRole("button",{name:"Add task"}).click();
  await expect(page.getByText("Repeats every 3 days")).toBeVisible();
});

test("insertion sort pauses and resumes without losing input values", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/algorithm-visualizer");
  const workspace = page.locator(".utility-page-workspace");
  const bars = workspace.locator("div[title][style*='height:']");
  const values = async () => (await bars.evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute("title"))))).sort((a,b)=>a-b);
  await expect(bars).toHaveCount(20);
  const original = await values();
  await workspace.getByRole("combobox").selectOption("insertion");
  await expect(workspace.getByRole("combobox")).toHaveValue("insertion");
  expect(await values()).toEqual(original);
  await page.getByRole("button",{name:"Sort",exact:true}).click();
  await expect(workspace.getByRole("status")).not.toHaveText("Comparisons: 0");
  await page.getByRole("button",{name:"Pause"}).click();
  const count = await workspace.getByRole("status").innerText();
  expect(await values()).toEqual(original);
  await expect(page.getByRole("button",{name:"Resume"})).toBeVisible();
  await page.getByRole("button",{name:"Resume"}).click();
  await expect(page.getByRole("button",{name:"Replay"})).toBeVisible({timeout:15000});
  expect(await values()).toEqual(original);
  expect(Number((await workspace.getByRole("status").innerText()).split(":")[1])).toBeGreaterThanOrEqual(Number(count.split(":")[1]));
});

test("late markdown import does not overwrite a newer draft", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/markdown-editor");
  await page.evaluate(() => {
    File.prototype.text = () => new Promise(resolve => { (window as unknown as { finishMarkdown: () => void }).finishMarkdown = () => resolve("Imported text"); });
  });
  await page.locator(".markdown-editor input[type=file]").setInputFiles({name:"notes.md",mimeType:"text/markdown",buffer:Buffer.from("Imported text")});
  await page.getByLabel("Markdown input").fill("Newer draft");
  await page.evaluate(() => (window as unknown as { finishMarkdown: () => void }).finishMarkdown());
  await expect(page.getByLabel("Markdown input")).toHaveValue("Newer draft");
});
