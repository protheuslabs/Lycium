import { expect, test } from "@playwright/test";

test("recurring tasks spawn an open next occurrence and reset the checklist", async ({page}) => {
  await page.goto("/Lycium/utilities/task-manager");
  const root=page.locator(".utility-page-workspace .study-task-manager");
  await expect(root).toHaveAttribute("aria-busy","false");
  await root.getByLabel("Task title").fill("Daily review");
  await root.getByLabel("Task due date").fill("2027-01-02");
  await root.getByLabel("Task recurrence").selectOption("daily");
  await root.getByRole("button",{name:"Add task"}).click();
  const card=root.locator(".study-task-card");
  await card.locator("summary").click();
  await card.getByRole("textbox",{name:"Add checklist item to Daily review"}).fill("Read chapter");
  await card.getByRole("button",{name:"Add checklist item to Daily review"}).click();
  await card.getByRole("checkbox",{name:/Read chapter/}).check();
  await card.getByRole("button",{name:"Complete Daily review"}).click();
  await expect(card).toContainText("Jan 3");
  await expect(card).toContainText("0/1");
  await card.locator("summary").click();
  await card.getByRole("button",{name:"Remove checklist item Read chapter"}).click();
  await expect(card).toContainText("0/0");
  await page.reload();
  await expect(card).toContainText("Jan 3");
  await expect(card).toContainText("0/0");
});

test("timebox edits preserve completion and reflect the scheduled total",async({page})=>{
  await page.goto("/Lycium/utilities/timeboxing-planner");
  const root=page.locator(".utility-page-workspace .timeboxing-planner");
  await expect(root).toHaveAttribute("aria-busy","false");
  await root.getByLabel("Planning day").fill("2027-01-03");
  await root.getByLabel("Task or activity").fill("Review notes");
  await root.getByRole("button",{name:"Add time block"}).click();
  await root.getByRole("button",{name:"Complete Review notes"}).click();
  await root.getByRole("button",{name:"Edit Review notes"}).click();
  await root.getByLabel("Task or activity").fill("Review flashcards");
  await root.getByLabel("End time").fill("10:30");
  await root.getByRole("button",{name:"Save time block"}).click();
  await expect(root).toContainText("90 min scheduled · 0 min remaining");
  await expect(root.getByRole("button",{name:"Reopen Review flashcards"})).toBeVisible();
  await page.reload();
  await expect(root.getByRole("button",{name:"Reopen Review flashcards"})).toBeVisible();
});

test("reference bulk selections clear when the list filter changes",async({page})=>{
  await page.goto("/Lycium/utilities/reference-manager");
  const root=page.locator(".utility-page-workspace .reference-manager");
  await expect(root).toHaveAttribute("aria-busy","false");
  await root.getByLabel("Reference authors").fill("Ada Lovelace");
  await root.getByLabel("Reference title").fill("Notes");
  await root.getByLabel("Publication year").fill("1843");
  await root.getByRole("button",{name:"Save reference"}).click();
  await root.getByLabel("Select Notes").check();
  await expect(root.getByLabel("Bulk reference actions")).toBeVisible();
  await root.getByLabel("Search references").fill("No matching source");
  await expect(root.getByLabel("Bulk reference actions")).toHaveCount(0);
  await root.getByLabel("Search references").clear();
  await expect(root.getByLabel("Select Notes")).not.toBeChecked();
});

test("academic planner counts the selected week and formats half-hour event times",async({page})=>{
  await page.addInitScript(()=>{localStorage.setItem("lycium-academic-planner-v1:selected-date","2027-01-12");localStorage.setItem("lycium-academic-planner-v1",JSON.stringify({semesterStart:"2027-01-01",semesterEnd:"2027-03-01",events:[{id:"a",title:"This week",course:"",date:"2027-01-12",startMinute:570,endMinute:630,kind:"class"},{id:"b",title:"Next week",course:"",date:"2027-01-19",startMinute:540,endMinute:660,kind:"study"}]}));});
  await page.goto("/Lycium/utilities/academic-planner");
  const root=page.locator(".utility-page-workspace .academic-planner");
  await expect(root.getByLabel("Study workload")).toContainText("1 hours");
  await expect(root).toContainText("9:30 AM–10:30 AM");
  await root.getByRole("button",{name:/Tuesday, January 19/}).click();
  await expect(root.getByLabel("Study workload")).toContainText("2 hours");
});

test("routine removal can be undone and empty durations are not silently defaulted",async({page})=>{
  await page.goto("/Lycium/utilities/routine-builder");
  const step=page.getByLabel("Routine step",{exact:true});
  const minutes=page.getByLabel("Minutes",{exact:true});
  await step.fill("Review flashcards");
  await minutes.clear();
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await expect(page.getByRole("button",{name:"Remove Review flashcards"})).toHaveCount(0);
  await minutes.fill("12");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Remove Review flashcards"}).click();
  await page.getByRole("button",{name:"Undo removal of Review flashcards"}).click();
  await expect(page.getByRole("button",{name:"Remove Review flashcards"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button",{name:"Remove Review flashcards"})).toBeVisible();
});

test("an abandoned reference lookup cannot replace a newly started draft",async({page})=>{
  await page.addInitScript(()=>{
    const original=window.fetch.bind(window);
    window.fetch=(input,init)=>String(input).startsWith("https://api.crossref.org/works/") ? new Promise(resolve => {setTimeout(()=>resolve(new Response(JSON.stringify({message:{title:["Late metadata"],author:[{family:"Example"}],created:{"date-parts":[[2020]]}}}),{status:200})),400);}) : original(input,init);
  });
  await page.goto("/Lycium/utilities/reference-manager");
  const root=page.locator(".utility-page-workspace .reference-manager");
  await expect(root).toHaveAttribute("aria-busy","false");
  await root.getByLabel("Lookup DOI or ISBN").fill("10.1234/example");
  await root.getByRole("button",{name:"Find metadata"}).click();
  await root.getByRole("button",{name:"Add reference"}).click();
  await root.getByLabel("Reference title").fill("My draft");
  await expect(root.getByRole("button",{name:"Find metadata"})).toBeVisible();
  // The mocked response deliberately resolves even if aborted.
  await page.waitForTimeout(550);
  await expect(root.getByLabel("Reference title")).toHaveValue("My draft");
});
