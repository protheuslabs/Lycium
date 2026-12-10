import { expect, test } from "@playwright/test";

test("constructs an atom, isotope, and ion with undo and redo",async({page})=>{
  await page.goto("/Lycium/tools/atom");
  const canvas=page.getByRole("application",{name:"Atomic construction canvas"});
  await page.getByRole("button",{name:"proton",exact:true}).click();
  for(let index=0;index<6;index+=1)await canvas.click({position:{x:24,y:24}});
  await expect(page.getByText("Carbon",{exact:true})).toBeVisible();
  const tile=page.locator(".atom-element-tile"),tileBox=await tile.boundingBox(),symbolBox=await tile.locator("strong").boundingBox(),detailsBox=await page.locator(".atom-identity>div").boundingBox();
  if(!tileBox||!symbolBox||!detailsBox)throw new Error("Element identity layout is unavailable.");
  expect(Math.abs(symbolBox.x+symbolBox.width/2-(tileBox.x+tileBox.width/2))).toBeLessThan(2);
  expect(detailsBox.x).toBeGreaterThanOrEqual(tileBox.x+tileBox.width);
  for(let index=0;index<6;index+=1)await page.getByRole("button",{name:"Add neutron"}).click();
  const isotope=page.getByText("Isotope").locator("..").locator(".atomic-isotope");
  await expect(isotope.locator("sup")).toHaveText("12");
  await expect(isotope.locator("sub")).toHaveText("6");
  await expect(isotope.locator("span")).toHaveText("C");
  await page.getByRole("button",{name:"electron",exact:true}).click();
  for(let index=0;index<6;index+=1)await canvas.click({position:{x:24,y:24}});
  await page.getByRole("button",{name:"Remove electron"}).click();
  const ionNotation=page.getByText("Ion notation").locator("..");
  await expect(ionNotation.getByText("C+",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Undo"}).click();
  await expect(ionNotation.getByText("C",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Redo"}).click();
  await expect(ionNotation.getByText("C+",{exact:true})).toBeVisible();
});

test("updates sodium ionization and carbon isotopes in standalone and with reduced motion", async ({ page }) => {
  await page.goto("/Lycium/tools/atom");
  await page.getByLabel("Example").selectOption("sodiumIon");
  const counts = page.locator(".atom-count-controls > div");
  await expect(counts.nth(0).locator("b")).toHaveText("11");
  await expect(counts.nth(2).locator("b")).toHaveText("10");
  await page.getByRole("button", { name: "Add electron" }).click();
  await expect(counts.nth(2).locator("b")).toHaveText("11");
  await page.getByRole("button", { name: "Remove electron" }).click();
  await expect(counts.nth(2).locator("b")).toHaveText("10");
  await expect(page.getByText("Na+", { exact: true })).toBeVisible();

  await page.getByLabel("Example").selectOption("carbon12");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Add neutron" }).click();
  await page.getByRole("button", { name: "Add neutron" }).click();
  const isotope = page.getByText("Isotope").locator("..").locator(".atomic-isotope");
  await expect(isotope.locator("sup")).toHaveText("14");
  await expect(counts.nth(1).locator("b")).toHaveText("8");
  await page.getByRole("button", { name: "Remove neutron" }).click();
  await page.getByRole("button", { name: "Add neutron" }).click();
  await expect(isotope.locator("sup")).toHaveText("14");
  await page.getByLabel("Select isotope").selectOption("13");
  await expect(isotope.locator("sup")).toHaveText("13");
  await expect(counts.nth(1).locator("b")).toHaveText("7");
});

test("constructs and synchronizes an orbital diagram",async({page})=>{
  await page.goto("/Lycium/tools/atom");
  await page.getByLabel("Example").selectOption("oxygen18");
  await page.getByRole("button",{name:"Electron Configuration"}).click();
  await expect(page.getByText("1s2 2s2 2p4",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"2p orbital 1"}).click();
  await expect(page.getByText("Total electrons").locator("..").getByText("6",{exact:true})).toBeVisible();
});

test("assessment assistance is hidden and embedded workspaces are isolated",async({page})=>{
  await page.goto("/Lycium/tools/atom/embed");
  const studios=page.locator(".atom-studio");
  await expect(studios).toHaveCount(2);
  await expect(studios.nth(1).getByLabel("Example")).toHaveCount(0);
  await expect(studios.nth(1).getByText("Configuration representations are hidden.")).toHaveCount(0);
  await expect(studios.nth(1).locator(".atom-shell-label,.atom-shell-occupancy")).toHaveCount(0);
  await studios.nth(0).click();
  await page.keyboard.press("Control+z");
  await expect(studios.nth(1).getByText("Oxygen",{exact:true})).toHaveCount(0);
});

for (const { query, counts } of [
  { query: "", counts: ["0", "0", "0"] },
  { query: "?element=Na", counts: ["11", "12", "11"] },
  { query: "?element=NotAnElement", counts: ["0", "0", "0"] },
]) {
  test(`initializes Atom Studio from its URL (${query || "no query"})`, async ({ page }) => {
    await page.goto(`/Lycium/tools/atom${query}`);
    await expect(page.locator(".atom-count-controls b")).toHaveText(counts);
  });
}
