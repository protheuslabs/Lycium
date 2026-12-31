import { expect, test } from "@playwright/test";

test("Particle Studio keeps independent preset experiments and permits adding after removing a population", async ({page}, info) => {
  await page.goto("/Lycium/tools/particle");
  await page.getByRole("button",{name:/Gas in a Box/}).click();
  await page.getByLabel("Experiment title").fill("First gas run");
  await page.getByRole("button",{name:"Add population"}).click();
  await page.getByRole("button",{name:"Add population"}).click();
  await page.getByRole("button",{name:"Remove population"}).nth(1).click();
  await page.getByRole("button",{name:"Add population"}).click();
  await expect(page.locator(".particle-controls fieldset")).toHaveCount(3);
  await page.getByRole("button",{name:"Reset simulation"}).click();
  await expect(page.getByLabel("Live measurements")).toContainText("140 particles");
  await page.screenshot({path:info.outputPath("particle.png")});
  await page.getByRole("button",{name:"Experiments",exact:true}).click();
  await expect(page.locator(".document-recent-open").filter({hasText:"First gas run"})).toBeVisible();
  await page.getByRole("button",{name:/Gas in a Box/}).click();
  await page.getByLabel("Experiment title").fill("Second gas run");
  await page.getByRole("button",{name:"Experiments",exact:true}).click();
  await expect(page.locator(".document-recent-open")).toHaveCount(2);
  await expect(page.locator(".document-recent-open").filter({hasText:"First gas run"})).toBeVisible();
  await expect(page.locator(".document-recent-open").filter({hasText:"Second gas run"})).toBeVisible();
});

test("Reaction Studio reads superscript charges and retains measured quantities when balancing",async({page},info)=>{
  await page.goto("/Lycium/tools/reaction");
  await page.getByLabel("Paste equation").fill("Ba²⁺ + SO4²⁻ -> BaSO4");
  await page.getByRole("button",{name:"Load",exact:true}).click();
  await expect(page.getByRole("spinbutton",{name:"SO4 coefficient",exact:true})).toHaveValue("1");
  await expect(page.getByText("Atoms and charge are conserved.")).toBeVisible();
  await page.getByRole("button",{name:"Stoichiometry"}).click();
  await page.getByLabel("Ba initial amount",{exact:true}).fill("2");
  await page.getByLabel("SO4 initial amount",{exact:true}).fill("3");
  await page.getByRole("button",{name:"Equation Builder"}).click();
  await page.getByRole("spinbutton",{name:"Ba coefficient",exact:true}).fill("3");
  await page.getByRole("button",{name:"Balance equation"}).click();
  await page.getByRole("button",{name:"Stoichiometry"}).click();
  await expect(page.getByLabel("Ba initial amount",{exact:true})).toHaveValue("2");
  await expect(page.getByLabel("SO4 initial amount",{exact:true})).toHaveValue("3");
  await page.screenshot({path:info.outputPath("reaction.png")});
});

test("Blackboard cancels interrupted pointer gestures instead of committing incomplete shapes",async({page},info)=>{
  await page.goto("/Lycium/tools/blackboard");
  await expect(page.getByRole("heading",{name:"Blackboard"})).toBeVisible();
  const canvas=page.locator(".blackboard-canvas");
  await page.getByRole("button",{name:"Rectangle",exact:true}).click();
  const box=await canvas.boundingBox();
  if(!box) throw new Error("Missing canvas");
  await page.mouse.move(box.x+box.width*.25,box.y+box.height*.35);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.45,box.y+box.height*.52,{steps:4});
  await canvas.dispatchEvent("pointercancel");
  await page.mouse.up();
  await expect(page.locator(".blackboard-object")).toHaveCount(0);
  await page.mouse.move(box.x+box.width*.25,box.y+box.height*.35);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.45,box.y+box.height*.52,{steps:4});
  await page.mouse.up();
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await page.screenshot({path:info.outputPath("blackboard.png")});
});

test("Notebook Studio updates active tab name and preserves Unicode in exports",async({page},info)=>{
  await page.goto("/Lycium/utilities/notebook-studio");
  await expect(page.getByLabel("Notebook title")).toHaveValue("Scientific data analysis");
  await page.getByLabel("Notebook title").fill("Café 測定");
  await expect(page.getByRole("tab",{name:"Café 測定"})).toHaveAttribute("aria-selected","true");
  const download=page.waitForEvent("download");
  await page.getByTitle("Download Jupyter notebook",{exact:true}).click();
  expect((await download).suggestedFilename()).toBe("café-測定.ipynb");
  await page.screenshot({path:info.outputPath("notebook.png")});
});
