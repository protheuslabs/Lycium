import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("Text Expander preserves portable collision provenance across backup round trips", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/text-expander");
  const upload=page.getByLabel("Import snippet JSON");
  const incoming={name:"incoming.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify([{shortcut:";email",title:"Custom snippet",body:"portable body"}]))};
  await upload.setInputFiles(incoming);
  await expect(page.getByText("Imported 1 snippets; existing snippets were preserved.")).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export library",exact:true}).click()]);
  const backup=await readFile((await download.path())!);
  expect(JSON.parse(backup.toString()).find((item:{title:string})=>item.title==="Custom snippet").importedFromShortcut).toBe(";email");
  await page.evaluate(()=>localStorage.setItem("lycium-text-expander-v1","[]"));
  await page.reload();
  await expect(page.getByText("Save a snippet to start your library.")).toBeVisible();
  await upload.setInputFiles({name:"backup.json",mimeType:"application/json",buffer:backup});
  await expect(page.getByText("Imported 2 snippets; existing snippets were preserved.")).toBeVisible();
  await upload.setInputFiles(incoming);
  await expect(page.getByText("Imported 0 snippets; existing snippets were preserved.")).toBeVisible();
  await expect(page.locator(".text-expander-card").filter({hasText:"Custom snippet"})).toHaveCount(1);
});

test("Text Expander recovers consecutive deletions in original order", async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem("lycium-text-expander-v1",JSON.stringify([
    {id:"a",shortcut:";a",title:"First snippet",body:"one"},{id:"b",shortcut:";b",title:"Second snippet",body:"two"},{id:"c",shortcut:";c",title:"Third snippet",body:"three"}
  ])));
  await openUtility(page,"/Lycium/utilities/text-expander");
  await page.getByRole("button",{name:"Delete First snippet",exact:true}).click();
  await page.getByRole("button",{name:"Delete Second snippet",exact:true}).click();
  await page.getByRole("button",{name:"Undo delete Second snippet",exact:true}).click();
  await page.getByRole("button",{name:"Undo delete First snippet",exact:true}).click();
  await expect(page.locator(".text-expander-card strong")).toHaveText(["First snippet","Second snippet","Third snippet"]);
  await expect(page.getByRole("button",{name:/Undo delete/})).toHaveCount(0);
});
