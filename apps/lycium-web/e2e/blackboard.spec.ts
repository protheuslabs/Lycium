import { expect, test } from "@playwright/test";

const blackboardPath="/Lycium/tools/blackboard";

test("draws, inserts an instrument, navigates history, and preserves the board",async({page})=>{
  await page.goto(blackboardPath);
  await expect(page.getByRole("heading",{name:"Blackboard"})).toBeVisible();
  const canvas=page.locator(".blackboard-canvas");
  const box=await canvas.boundingBox();
  if(!box)throw new Error("Blackboard canvas is unavailable.");
  await page.getByRole("button",{name:"Rectangle"}).click();
  await page.mouse.move(box.x+box.width*.3,box.y+box.height*.35);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.52,box.y+box.height*.58,{steps:6});
  await page.mouse.up();
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await page.getByLabel("Insert").selectOption("molecule");
  await expect(page.locator(".blackboard-object")).toHaveCount(2);
  await page.getByRole("button",{name:"Undo"}).click();
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await page.getByRole("button",{name:"Redo"}).click();
  await expect(page.locator(".blackboard-object")).toHaveCount(2);
  await page.getByLabel("Board name").fill("Chemistry explanation");
  await page.getByLabel("Download",{exact:true}).click();
  await page.getByRole("button",{name:"Save board locally"}).click();
  await expect(page.locator(".blackboard-status")).toHaveText("Board saved locally.");
  await expect(page.getByLabel("Board name")).toHaveValue("Chemistry explanation");
});

test("supports canvas and viewport controls",async({page})=>{
  await page.goto(blackboardPath);
  await page.getByLabel("Canvas").selectOption("blackboard");
  await expect(page.locator(".blackboard")).toHaveAttribute("data-background","blackboard");
  await page.getByRole("button",{name:"Zoom in"}).click();
  await expect(page.locator(".blackboard-zoom")).toContainText("118%");
  await page.getByRole("button",{name:"Reset viewport"}).click();
  await expect(page.locator(".blackboard-zoom")).toContainText("100%");
});

test("supports inline text, reverse-direction lines, marquee selection, and transforms",async({page})=>{
  await page.goto(blackboardPath);
  const canvas=page.locator(".blackboard-canvas"),box=await canvas.boundingBox();
  if(!box)throw new Error("Blackboard canvas is unavailable.");
  await page.getByRole("button",{name:"Text"}).click();
  await page.mouse.click(box.x+box.width*.5,box.y+box.height*.32);
  await page.getByLabel("Canvas text").fill("Energy is conserved");
  await page.mouse.click(box.x+box.width*.8,box.y+box.height*.25);
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await page.getByRole("button",{name:"Line"}).click();
  await page.mouse.move(box.x+box.width*.7,box.y+box.height*.62);await page.mouse.down();await page.mouse.move(box.x+box.width*.54,box.y+box.height*.46,{steps:5});await page.mouse.up();
  await expect(page.locator(".blackboard-object")).toHaveCount(2);
  await page.getByRole("button",{name:"Select"}).click();
  await page.mouse.move(box.x+box.width*.18,box.y+box.height*.18);await page.mouse.down();await page.mouse.move(box.x+box.width*.88,box.y+box.height*.78,{steps:5});await page.mouse.up();
  await expect(page.locator(".canvas-selection-bounds")).toHaveCount(2);
  await expect(page.locator(".canvas-resize-handle")).toHaveCount(1);
  await expect(page.locator(".canvas-rotate-handle")).toHaveCount(1);
});

test("uses theme-aware drawing defaults and dismisses inline editors on the canvas",async({page})=>{
  await page.emulateMedia({colorScheme:"dark"});
  await page.goto(blackboardPath);
  await expect(page.locator(".blackboard")).toHaveAttribute("data-background","blackboard");
  await expect(page.getByRole("button",{name:"Pen"})).toHaveAttribute("data-active","true");
  const canvas=page.locator(".blackboard-canvas"),box=await canvas.boundingBox();
  if(!box)throw new Error("Blackboard canvas is unavailable.");
  await page.mouse.move(box.x+box.width*.35,box.y+box.height*.4);await page.mouse.down();await page.mouse.move(box.x+box.width*.48,box.y+box.height*.48,{steps:5});await page.mouse.up();
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await expect(page.locator(".canvas-selection-bounds")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Pen"})).toHaveAttribute("data-active","true");
  await page.getByRole("button",{name:"Equation"}).click();
  await page.mouse.click(box.x+box.width*.55,box.y+box.height*.3);
  await expect(page.locator(".blackboard-inline-equation")).toBeVisible();
  await page.mouse.click(box.x+box.width*.8,box.y+box.height*.7);
  await expect(page.locator(".blackboard-inline-equation")).toHaveCount(0);
  await expect(page.locator(".blackboard-object")).toHaveCount(1);
  await expect(page.getByRole("button",{name:"Select"})).toHaveAttribute("data-active","true");
});
