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
  await page.getByRole("button",{name:"Save board"}).click();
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
