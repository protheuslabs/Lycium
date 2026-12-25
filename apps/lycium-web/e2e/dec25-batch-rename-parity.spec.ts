import { expect,test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import {readFile} from "node:fs/promises";
import {openUtility} from "./fixtures/openUtility";

test("literal rename match case and occurrence options govern preview and both exports", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/batch-renamer");
  await page.getByLabel("Select files to rename").setInputFiles({name:"Alpha-alpha-alpha.txt",mimeType:"text/plain",buffer:Buffer.from("test file")});
  await page.getByLabel("Add sequence numbers").uncheck();
  await page.getByLabel("Prefix",{exact:true}).fill("");
  await page.getByLabel("Find",{exact:true}).fill("alpha");
  await page.getByLabel("Replace with",{exact:true}).fill("X");
  await expect(page.getByText("Alpha-X-X.txt",{exact:true})).toBeVisible();
  await page.getByLabel("Replace all occurrences").uncheck();
  await expect(page.getByText("Alpha-X-alpha.txt",{exact:true})).toBeVisible();
  await page.getByLabel("Match case").uncheck();
  await expect(page.getByText("X-alpha-alpha.txt",{exact:true})).toBeVisible();
  const [one] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Save",exact:true}).click()]);
  expect(one.suggestedFilename()).toBe("X-alpha-alpha.txt");
  expect(await readFile((await one.path())!,"utf8")).toBe("test file");
  await page.getByLabel("Replace all occurrences").check();
  await expect(page.getByText("X-X-X.txt",{exact:true})).toBeVisible();
  const [zip] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Download renamed ZIP"}).click()]);
  const entries = unzipSync(new Uint8Array(await readFile((await zip.path())!)));
  expect(Object.keys(entries)).toEqual(["X-X-X.txt"]);
  expect(strFromU8(entries["X-X-X.txt"]!)).toBe("test file");
});
