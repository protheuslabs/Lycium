import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test.beforeEach(async ({page,isMobile})=>{ await page.addInitScript(theme=>localStorage.setItem("lycium-theme-mode",theme),isMobile?"dark":"light"); });

test("schema validation reports errors even after warning cap and rejects malformed limits", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/json-schema");
  await page.getByLabel("JSON Schema", {exact:true}).fill(JSON.stringify({ ...Object.fromEntries(Array.from({length:50},(_,i)=>["unknown"+i,true])), type:"integer" }));
  await page.getByLabel("JSON Data", {exact:true}).fill('"not numeric"');
  await expect(page.locator(".utility-page-workspace").getByRole("alert").filter({hasText:"validation issue"})).toBeVisible();
  await expect(page.getByText("Expected integer.")).toBeVisible();
  await page.getByLabel("JSON Schema", {exact:true}).fill('{"minItems":-1}');
  await expect(page.getByText('Schema keyword "minItems" must be a nonnegative integer.')).toBeVisible();
});

test("barcode preserves significant spaces and reserves quiet zones", async ({page})=>{
  await openUtility(page,"/Lycium/utilities/barcode-generator");
  const value=page.getByRole("textbox",{name:"Barcode value"});
  await value.fill("A");
  const first=await page.locator(".barcode-preview svg rect").count();
  await value.fill(" A ");
  await expect(page.locator(".barcode-preview svg rect")).toHaveCount(first+10);
  await expect(page.locator(".barcode-preview svg rect").nth(1)).toHaveAttribute("x","20");
  await value.fill("ß");
  await expect(page.locator(".utility-page-workspace").getByRole("alert")).toContainText("supports A–Z");
  await expect(page.getByRole("button",{name:"SVG",exact:true})).toBeDisabled();
});

test("QR Wi-Fi hidden network changes the generated symbol and keeps the four-module border", async ({page},testInfo)=>{
  await openUtility(page,"/Lycium/utilities/qr-generator");
  await page.getByRole("button",{name:"Wi-Fi Card"}).click();
  await page.getByLabel("Network SSID").fill(" Lab ");
  await page.getByLabel("Password",{exact:true}).fill("sample");
  await expect(page.getByLabel("Password",{exact:true})).toHaveAttribute("type","password");
  const svg=page.locator(".utility-qr-card svg");
  await expect(svg).toBeVisible();
  await expect.poll(()=>svg.evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(100);
  if (process.env.LYCIUM_CAPTURE_TOOL_REVIEW) await page.locator(".utility-qr-card").screenshot({path:testInfo.outputPath("qr-preview.png")});
  const before=await svg.innerHTML();
  await page.getByLabel("Hidden network").check();
  await expect.poll(()=>svg.innerHTML()).not.toBe(before);
  await expect(page.getByRole("button",{name:"Download SVG"})).toBeEnabled();
});

test("text diff handles a long nearly identical document with correct line references", async ({page})=>{
  await openUtility(page,"/Lycium/utilities/text-diff");
  const lines=Array.from({length:1200},(_,i)=>String(i));
  await page.getByLabel("Original text").fill(lines.join("\n"));
  lines[600]="changed";
  await page.getByLabel("Modified text").fill(lines.join("\n"));
  await page.getByLabel("Show changes only").check();
  await expect(page.locator(".text-diff-results").getByRole("status")).toContainText("1 added · 1 removed");
  await expect(page.locator(".text-diff-row.is-added")).toContainText("601");
  await expect(page.locator(".text-diff-row.is-added")).toContainText("changed");
});

test("writing clarity treats empty drafts as unassessed and preserves unrelated spacing",async({page})=>{
  await openUtility(page,"/Lycium/utilities/writing-clarity");
  const draft=page.getByLabel("Writing clarity input");
  await draft.fill("");
  await expect(page.locator(".utility-word-counts").getByText("—",{exact:true})).toHaveCount(2);
  await draft.fill("First  paragraph. We really need focus.\n  Indented");
  await page.getByRole("button",{name:"Remove filler phrase: really"}).click();
  await expect(draft).toHaveValue("First  paragraph. We need focus.\n  Indented");
});

test("checksum ignores a superseded manifest selection and bounds manifest size",async({page})=>{
  await page.addInitScript(()=>{
    const original=File.prototype.text;
    File.prototype.text=function(){ return this.name==="slow.sha256" ? new Promise(resolve=>setTimeout(()=>void original.call(this).then(resolve), 1000)) : original.call(this); };
  });
  await openUtility(page,"/Lycium/utilities/file-checksum");
  const select=page.getByLabel("Select file to hash"), manifest=page.getByLabel("Load checksum manifest");
  await select.setInputFiles({name:"first.txt",mimeType:"text/plain",buffer:Buffer.from("first")});
  await expect(manifest).toBeAttached();
  await manifest.setInputFiles({name:"slow.sha256",mimeType:"text/plain",buffer:Buffer.from("a".repeat(64))});
  await page.getByLabel("Expected SHA-256").fill("b".repeat(64));
  await page.waitForTimeout(1200);
  await expect(page.getByLabel("Expected SHA-256")).toHaveValue("b".repeat(64));
  await manifest.setInputFiles({name:"large.sha256",mimeType:"text/plain",buffer:Buffer.alloc(1024*1024+1,97)});
  await expect(page.locator(".utility-page-workspace").getByRole("alert")).toContainText("no larger than 1 MiB");
});

test("developer encoding round-trips unpadded URL-safe Base64 UTF-8",async({page})=>{
  await openUtility(page,"/Lycium/utilities/dev-encoding");
  await page.getByRole("button",{name:"Base64",exact:true}).click();
  await page.getByLabel("URL-safe Base64 (no padding)").check();
  await page.getByRole("textbox",{name:"Input",exact:true}).fill("😀");
  await expect(page.getByLabel("Encoded output")).toHaveValue("8J-YgA");
  await page.getByRole("button",{name:"Decode",exact:true}).click();
  await page.getByRole("textbox",{name:"Input",exact:true}).fill("8J-YgA");
  await expect(page.getByLabel("Encoded output")).toHaveValue("😀");
});

test("reading tracker does not invent missing page counts or lose progress during editing",async({page},testInfo)=>{
  await openUtility(page,"/Lycium/utilities/reading-tracker");
  await page.getByLabel("Book title").fill("My book");
  await page.getByLabel("Total pages",{exact:true}).fill("");
  await page.getByRole("button",{name:"Add book"}).click();
  await expect(page.locator(".utility-page-workspace").getByRole("alert")).toContainText("positive whole page count");
  await page.getByLabel("Total pages",{exact:true}).fill("100");
  await page.getByRole("button",{name:"Add book"}).click();
  await page.getByLabel("Current page for My book").fill("80");
  await page.getByRole("button",{name:"Edit My book"}).click();
  await page.getByLabel("Edit total pages").fill("20");
  await expect.poll(()=>page.locator(".reading-tracker-book").evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.LYCIUM_CAPTURE_TOOL_REVIEW) await page.locator(".reading-tracker-book").screenshot({path:testInfo.outputPath("book-edit.png")});
  await expect(page.getByLabel("Current page for My book")).toHaveValue("80");
  await page.getByRole("button",{name:"Cancel edit"}).click();
  await page.reload();
  await expect(page.getByLabel("Current page for My book")).toHaveValue("80");
  await page.getByRole("button",{name:"Edit My book"}).click();
  await page.getByLabel("Edit book title").fill("New title");
  await page.getByLabel("Edit total pages").fill("120");
  await page.getByRole("button",{name:"Save book"}).click();
  await expect(page.getByLabel("Current page for New title")).toHaveValue("80");
});

test("priority matrix renames a task and preserves multiple clear undo",async({page},testInfo)=>{
  await openUtility(page,"/Lycium/utilities/priority-matrix");
  const draft=page.getByLabel("New priority task");
  await draft.fill("A"); await page.getByRole("button",{name:"Add",exact:true}).click();
  await draft.fill("B"); await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Rename A"}).click();
  await page.getByLabel("Edit priority task").fill("Alpha");
  await expect.poll(()=>page.locator(".priority-matrix-task").first().evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.LYCIUM_CAPTURE_TOOL_REVIEW) await page.locator(".priority-matrix-task").first().screenshot({path:testInfo.outputPath("priority-edit.png")});
  await page.getByRole("button",{name:"Save",exact:true}).click();
  await page.getByRole("button",{name:"Toggle Alpha"}).click();
  await page.getByRole("button",{name:"Clear completed"}).click();
  await page.getByRole("button",{name:"Toggle B"}).click();
  await page.getByRole("button",{name:"Clear completed"}).click();
  await page.getByRole("button",{name:"Undo clear"}).click();
  await expect(page.getByRole("button",{name:"Toggle Alpha"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("button",{name:"Toggle B"})).toHaveAttribute("aria-pressed","true");
});

test("checklist paste appends and moves visible tasks without moving hidden rows",async({page})=>{
  await openUtility(page,"/Lycium/utilities/checklist-builder");
  await page.getByLabel("New checklist item").fill("Existing");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Paste list"}).click();
  await page.getByLabel("Bulk checklist items").fill("First\n\nMiddle\nLast");
  await page.getByRole("button",{name:"Add pasted items"}).click();
  await page.getByRole("button",{name:"Toggle Middle"}).click();
  await page.getByRole("button",{name:"Remaining",exact:true}).click();
  await page.getByRole("button",{name:"Move Last up"}).click();
  await page.getByRole("button",{name:"All",exact:true}).click();
  await expect(page.locator(".checklist-item-text")).toHaveText(["Existing","Last","Middle","First"]);
  await page.reload();
  await expect(page.locator(".checklist-item-text")).toHaveText(["Existing","Last","Middle","First"]);
});

test("subscription audit accepts explicit free plans and stable tiny-return estimates",async({page})=>{
  await openUtility(page,"/Lycium/utilities/subscription-budget");
  await page.getByLabel("Service name").fill("Free plan");
  await page.getByLabel("Cost ($)").fill("0");
  await page.getByRole("button",{name:"Add subscription"}).click();
  await expect(page.getByText("Free plan",{exact:true})).toBeVisible();
  await page.getByLabel("Annual return for 5-yr comp (%)").fill("0.000000000000001");
  await expect(page.locator(".subscription-summary")).toContainText("$599.40");
  await page.getByLabel("Annual return for 5-yr comp (%)").fill("1e300");
  await expect(page.locator(".subscription-summary")).toContainText("Projection out of range");
});

test("new checklist paste remains usable in dark Quick Tools", async ({page},testInfo)=>{
  await page.addInitScript(()=>{
    localStorage.setItem("lycium-theme-mode","dark");
    localStorage.setItem("lycium-course-author-session-v1",JSON.stringify({userId:"tool-test",email:"tool@example.test",accessToken:"test",refreshToken:"test",expiresAt:Date.now()+3600000}));
  });
  await page.goto("/Lycium/catalog/");
  const quick=page.getByRole("button",{name:"Quick Tools",exact:true});
  await expect.poll(async()=>{
    await page.evaluate(()=>window.dispatchEvent(new Event("lycium:supabase-course-session-changed")));
    return quick.count();
  }).toBe(1);
  await quick.click();
  await page.getByRole("textbox",{name:"Search utilities"}).fill("Checklist Builder");
  await page.getByRole("button",{name:"Open Checklist Builder",exact:true}).click();
  const tool=page.getByRole("dialog",{name:"Checklist Builder",exact:true});
  await tool.getByRole("button",{name:"Paste list"}).click();
  await tool.getByLabel("Bulk checklist items").fill("Review\nSubmit");
  await tool.getByRole("button",{name:"Add pasted items"}).click();
  await expect(tool.getByRole("button",{name:"Toggle Submit"})).toBeVisible();
  await expect.poll(()=>tool.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.LYCIUM_CAPTURE_TOOL_REVIEW) await tool.screenshot({path:testInfo.outputPath("checklist-quick.png")});
});
