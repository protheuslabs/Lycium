import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test.beforeEach(async ({page,isMobile}) => {
  await page.addInitScript(theme=>localStorage.setItem("lycium-theme-mode",theme),isMobile?"dark":"light");
});

test("memory quiz preserves a draft without exposing removal controls", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/memory-palace");
  await page.getByLabel("Memory location").fill("Library");
  await page.getByLabel("Fact to remember").fill("Synthetic fact");
  await page.getByRole("button", { name:"Recall Quiz Mode" }).click();
  await expect(page.getByRole("button", { name:"Remove Front Door" })).toHaveCount(0);
  await page.getByRole("button", { name:"Show Facts" }).click();
  await expect(page.getByLabel("Memory location")).toHaveValue("Library");
  await expect(page.getByLabel("Fact to remember")).toHaveValue("Synthetic fact");
  await page.getByRole("button", {name:"Add station"}).click();
  await expect(page.getByText("Station 3 · Library")).toBeVisible();
});

test("memory removal can be undone with original position and content", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/memory-palace");
  await page.getByRole("button", { name:"Remove Front Door" }).click();
  await expect(page.getByText("Station 1 · Kitchen Table")).toBeVisible();
  await page.getByRole("button", { name:"Undo remove Front Door" }).click();
  await expect(page.locator(".memory-palace-card-heading > span").first()).toHaveText("Station 1 · Front Door");
  await expect(page.getByText("ATP is the primary energy currency of the cell")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Station 1 · Front Door")).toBeVisible();
});

test("wiki links normalize duplicates and clear search on navigation and creation", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/personal-wiki");
  await page.getByRole("textbox", {name:"Edit Home"}).fill("[[ Study Notes ]] [[STUDY NOTES]] [[ ]]");
  const links=page.locator(".personal-wiki-editor .personal-wiki-links").first().getByRole("button");
  await expect(links).toHaveCount(1);
  await page.getByLabel("Search wiki titles and page content").fill("nonexistent");
  await links.first().click();
  await expect(page.getByRole("heading",{name:"Study Notes",exact:true})).toBeVisible();
  await expect(page.getByLabel("Search wiki titles and page content")).toHaveValue("");
  await expect(page.getByRole("navigation",{name:"Wiki pages"}).getByRole("button",{name:"Study Notes"})).toHaveAttribute("aria-current","page");
  await page.getByLabel("Search wiki titles and page content").fill("nonexistent");
  await page.getByLabel("New page title").fill("Research");
  await page.getByRole("button",{name:"Create page"}).click();
  await expect(page.getByRole("navigation",{name:"Wiki pages"}).getByRole("button",{name:"Research"})).toHaveAttribute("aria-current","page");
});

test("idea capture resets old scoring assumptions and reveals newly saved item", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/idea-incubator");
  await page.getByRole("button",{name:"Edit Interactive flashcards for anatomy"}).click();
  await page.getByLabel("Impact:").selectOption("1");
  await page.getByLabel("Effort:").selectOption("5");
  await page.getByRole("button",{name:"Save idea"}).click();
  await expect(page.getByLabel("Impact:")).toHaveValue("4");
  await expect(page.getByLabel("Effort:")).toHaveValue("2");
  await page.getByRole("button",{name:"Ready",exact:true}).click();
  await page.getByLabel("Ideas search").fill("none");
  await page.getByLabel("Idea title").fill("A new idea");
  await page.getByRole("button",{name:"Add Idea"}).click();
  await expect(page.getByText("A new idea",{exact:true})).toBeVisible();
  await expect(page.getByLabel("Ideas search")).toHaveValue("");
  await expect(page.getByLabel("Stage for A new idea")).toHaveValue("Raw");
});

test("teleprompter replays completed script and stops on script edits",async ({page})=>{
  await openUtility(page,"/Lycium/utilities/teleprompter");
  const stage=page.locator(".teleprompter-scroll-area");
  const script=page.getByRole("textbox",{name:"Script"});
  const controls=page.locator(".utility-row-actions").filter({has:page.getByRole("button",{name:"Reset",exact:true})});
  await script.fill(Array.from({length:40},(_,i)=>`Line ${i+1}: a long presentation example.`).join("\n"));
  await stage.evaluate(el=>el.scrollTop=el.scrollHeight);
  await controls.getByRole("button",{name:"Start",exact:true}).click();
  await expect(controls.getByRole("button",{name:"Pause",exact:true})).toBeVisible();
  await expect.poll(()=>stage.evaluate(el=>el.scrollTop)).toBeLessThan(await stage.evaluate(el=>el.scrollHeight-el.clientHeight));
  await script.fill("New script");
  await expect(controls.getByRole("button",{name:"Start",exact:true})).toBeVisible();
  await expect.poll(()=>stage.evaluate(el=>el.scrollTop)).toBe(0);
  await script.fill("   ");
  await expect(controls.getByRole("button",{name:"Start",exact:true})).toBeDisabled();
});

test("text diff changes-only report excludes common lines", async ({page})=>{
  await openUtility(page,"/Lycium/utilities/text-diff");
  await page.getByLabel("Original text").fill("common\nold");
  await page.getByLabel("Modified text").fill("common\nnew");
  await page.getByLabel("Show changes only").check();
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export changes",exact:true}).click();
  const stream=await (await pending).createReadStream();
  const chunks:Uint8Array[]=[]; for await(const chunk of stream) chunks.push(chunk);
  const contents=Buffer.concat(chunks).toString("utf8");
  expect(contents).toContain("old"); expect(contents).toContain("new"); expect(contents).not.toContain("common");
});
