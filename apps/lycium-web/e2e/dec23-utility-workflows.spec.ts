import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";

test("cron accepts named schedules and imports atomically", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/cron-builder");
  await page.getByLabel("Load cron expression").fill("0 9 * JAN MON-FRI");
  await page.getByRole("button", {name:"Load expression"}).click();
  await expect(page.getByLabel("Cron expression", {exact:true})).toHaveText("0 9 * JAN MON-FRI");
  await expect(page.getByRole("region", {name:"Next scheduled runs"}).locator("time")).toHaveCount(3);
  await page.getByLabel("Load cron expression").fill("invalid");
  await page.getByRole("button", {name:"Load expression"}).click();
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("five fields");
  await expect(page.getByLabel("Cron expression", {exact:true})).toHaveText("0 9 * JAN MON-FRI");
});
test("batch rename can pad or omit sequence numbers and exports same names",async ({page})=>{
  await openUtility(page,"/Lycium/utilities/batch-renamer");
  await page.getByLabel("Select files to rename").setInputFiles([{name:"Lecture A.txt",mimeType:"text/plain",buffer:Buffer.from("first")},{name:"Lecture B.txt",mimeType:"text/plain",buffer:Buffer.from("second")}]);
  await page.getByLabel("Sequence digits").fill("3");
  await expect(page.getByText("study-Lecture-A-001.txt",{exact:true})).toBeVisible();
  await page.getByLabel("Add sequence numbers").uncheck();
  await expect(page.getByText("study-Lecture-A.txt",{exact:true})).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Download renamed ZIP"}).click()]);
  const entries=unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(entries).sort()).toEqual(["study-Lecture-A.txt","study-Lecture-B.txt"]);
  expect(strFromU8(entries["study-Lecture-A.txt"]!)).toBe("first");
});
test("mole-mass requires an entered amount, accepts zero, and reports overflow",async({page})=>{
  await openUtility(page,"/Lycium/utilities/mole-mass");
  await page.getByLabel("Amount",{exact:true}).fill("");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("Enter an amount");
  await expect(page.locator("output")).toHaveText("—");
  await page.getByLabel("Amount",{exact:true}).fill("0");
  await expect(page.locator("output")).toContainText("0.0000 mol");
  await page.getByLabel("Convert from").selectOption("moles");
  await page.getByLabel("Amount",{exact:true}).fill("1e300");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("supported numeric range");
  await openUtility(page,"/Lycium/utilities/mole-mass?q=invalid");
  await expect(page.getByLabel("Formula",{exact:true})).toHaveValue("invalid");
  await expect(page.locator("output")).toHaveText("—");
});
test("molarity distinguishes blank and zero in both input modes",async({page})=>{
  await openUtility(page,"/Lycium/utilities/molarity");
  await page.getByLabel("Solute amount").fill("");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("Enter the solute amount");
  await page.getByLabel("Solute amount").fill("0");
  await expect(page.locator("output")).toContainText("0.0000 mol/L");
  await page.getByLabel("Calculate from").selectOption("mass");
  await page.getByLabel("Solute mass").fill("");
  await expect(page.locator("output")).toHaveText("—");
  await page.getByLabel("Solute mass").fill("0");
  await expect(page.locator("output")).toContainText("0.0000 mol/L");
  await page.getByLabel("Calculate from").selectOption("moles");
  await page.getByLabel("Solute amount").fill("1e308");
  await page.getByLabel("Solution volume").fill("0.01");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("supported numeric range");
});
test("dilution treats whitespace as unknown and rejects zero final volume",async({page})=>{
  await openUtility(page,"/Lycium/utilities/dilution");
  await page.getByLabel("Initial volume").fill(" ");
  await expect(page.locator("output")).toContainText("V₁ = 0.10000");
  await page.getByLabel("Initial volume").fill("0");
  await page.getByLabel("Final volume").fill("");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("Final solution volume");
  await expect(page.locator("output")).toHaveText("—");
});
test("vector normalization and small angle remain accurate",async({page})=>{
  await openUtility(page,"/Lycium/utilities/vector-calculator");
  const a=page.getByRole("group",{name:"Vector A"}), b=page.getByRole("group",{name:"Vector B"});
  await page.getByLabel("Operation").selectOption("normalize");
  await a.getByLabel("x",{exact:true}).fill("1.7e308");
  await a.getByLabel("y",{exact:true}).fill("1.7e308");
  await expect(page.locator("output")).toHaveText("0.70710678, 0.70710678, 0");
  await a.getByLabel("x",{exact:true}).fill("1");
  await a.getByLabel("y",{exact:true}).fill("0");
  await page.getByLabel("Operation").selectOption("angle");
  await b.getByLabel("x",{exact:true}).fill("1");
  await b.getByLabel("y",{exact:true}).fill("1e-9");
  await expect(page.locator("output")).toHaveText(/5\.729578e-8°/);
});
test("resistance accepts a pasted column without treating missing entries as zero",async({page})=>{
  await openUtility(page,"/Lycium/utilities/resistance-calculator");
  await page.getByLabel("Resistances (Ω), comma or newline-separated").fill("10\n20;30");
  await expect(page.locator("output")).toHaveText("60 Ω");
  await page.getByLabel("Resistances (Ω), comma or newline-separated").fill("10,,20");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("positive resistances");
});
test("voltage divider avoids intermediate overflow",async({page})=>{
  await openUtility(page,"/Lycium/utilities/voltage-divider");
  await page.getByLabel("Upper resistor R₁ (Ω)",{exact:true}).fill("1e308");
  await page.getByLabel("Lower resistor R₂ (Ω)",{exact:true}).fill("1e308");
  await expect(page.locator("output")).toHaveText("6 V");
});
test("electrical power rejects inconsistent low-power quantities",async({page})=>{
  await openUtility(page,"/Lycium/utilities/electrical-power");
  await page.getByLabel("Solve for").selectOption("resistance");
  await page.getByLabel("Voltage unit").selectOption("m");
  await page.getByLabel("Voltage (mV)",{exact:true}).fill("1");
  await page.getByLabel("Current unit").selectOption("u");
  await page.getByLabel("Current (µA)",{exact:true}).fill("1");
  await page.getByLabel("Power (W)",{exact:true}).fill("9e-9");
  await expect(page.locator(".utility-chemistry").getByRole("alert")).toContainText("inconsistent");
  await page.getByLabel("Power (W)",{exact:true}).fill("1e-9");
  await expect(page.locator("output")).toHaveText("1000 Ω");
});
test("new cron and chemistry workflows also work in dark Quick Tools",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("lycium-theme-mode","dark"));
  await openUtility(page,"/Lycium/utilities/reading-time-estimator");
  await page.getByRole("button",{name:"Quick Tools",exact:true}).click();
  const open=async(name:string)=>{
    await page.getByLabel("Search utilities").fill(name);
    await page.getByRole("button",{name:"Open "+name,exact:true}).click();
    return page.getByRole("dialog",{name,exact:true});
  };
  const cron=await open("Cron Expression Builder");
  await cron.getByLabel("Load cron expression").fill("0 9 * * MON-FRI");
  await cron.getByRole("button",{name:"Load expression"}).click();
  await expect(cron.getByLabel("Cron expression",{exact:true})).toHaveText("0 9 * * MON-FRI");
  await cron.getByRole("button",{name:"Back to Quick Tools"}).click();
  const mol=await open("Molarity Calculator");
  await mol.getByLabel("Solute amount").fill("");
  await expect(mol.locator("output")).toHaveText("—");
  await mol.getByLabel("Solute amount").fill("0");
  await expect(mol.locator("output")).toContainText("0.0000 mol/L");
});
