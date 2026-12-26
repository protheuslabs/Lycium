import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("travel stops edit without duplicates and preserve export order", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/travel-planner");
  await page.getByLabel("Activity title").fill("Museum");
  await page.getByRole("button", { name: "Add Stop" }).click();
  await page.getByRole("button", { name: "Edit Museum" }).click();
  await page.getByLabel("Activity title").fill("Art Museum");
  await page.getByLabel("Location", {exact:true}).fill("Main Street");
  await page.getByRole("button", { name: "Save Stop" }).click();
  await page.getByRole("button", { name: "Move Art Museum up" }).click();
  await expect(page.locator(".travel-stop strong")).toHaveText(["Art Museum", "Flight & Hotel Check-in"]);
  await page.reload();
  await expect(page.locator(".travel-stop strong")).toHaveText(["Art Museum", "Flight & Hotel Check-in"]);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export itinerary" }).click();
  const stream = await (await pending).createReadStream();
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const output = Buffer.concat(chunks).toString("utf8");
  expect(output.indexOf("Art Museum")).toBeLessThan(output.indexOf("Flight & Hotel Check-in"));
  expect(output).toContain("Main Street");
});

test("workload moves a commitment and persists a zero-hour day", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/workload-planner");
  await page.getByLabel("Day for Part-time Shift").selectOption("Tue");
  await page.getByLabel("Tue capacity").fill("0");
  await expect(page.getByRole("progressbar", { name:"Tue workload" })).toHaveAttribute("aria-valuetext", "4 of 0 hours");
  await expect(page.getByRole("progressbar", { name:"Mon workload" })).toHaveAttribute("aria-valuetext", "5 of 8 hours");
  await page.reload();
  await expect(page.getByLabel("Day for Part-time Shift")).toHaveValue("Tue");
  await expect(page.getByLabel("Tue capacity")).toHaveValue("0");
  await page.getByLabel("Tue capacity").fill("");
  await expect(page.getByRole("progressbar", { name:"Tue workload" })).toHaveAttribute("aria-valuetext", "4 of 8 hours");
});

test("wiki creates distinct punctuation titles and navigates backlinks", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/personal-wiki");
  const form = page.locator(".personal-wiki-sidebar form");
  for (const title of ["A+B", "A B"]) {
    await form.getByPlaceholder("New page...").fill(title);
    await form.getByRole("button").click();
    await expect(page.getByRole("heading", {name:title, exact:true})).toBeVisible();
  }
  await page.getByRole("textbox", {name:"Edit A B"}).fill("See [[A+B]]");
  await page.getByRole("button", {name:"[[A+B]]", exact:true}).click();
  await page.getByRole("region", { name:"Backlinks" }).getByRole("button", {name:"A B",exact:true}).click();
  await expect(page.getByRole("textbox", {name:"Edit A B"})).toHaveValue("See [[A+B]]");
  await page.reload();
  await page.getByRole("navigation", {name:"Wiki pages"}).getByRole("button", {name:"A+B",exact:true}).click();
  await expect(page.getByRole("region", {name:"Backlinks"})).toContainText("A B");
});

test("memory station corrections and route reorder survive recall and reload", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/memory-palace");
  await page.getByRole("button", { name:"Edit Kitchen Table" }).click();
  await page.getByLabel("Fact to remember").fill("DNA pairs A-T and C-G");
  await page.getByRole("button", { name:"Save station" }).click();
  await page.getByRole("button", {name:"Move Kitchen Table earlier"}).click();
  await expect(page.locator(".memory-palace-card-heading > span").first()).toContainText("Station 1 · Kitchen Table");
  await page.reload();
  await page.getByRole("button", {name:"Recall Quiz Mode"}).click();
  await expect(page.getByText("DNA pairs A-T and C-G")).toHaveCount(0);
  await page.locator(".memory-palace-card").first().getByRole("button", {name:"Recall the fact · Reveal"}).click();
  await expect(page.getByText("DNA pairs A-T and C-G")).toBeVisible();
});

test("idea scoring edits keep stage and searchable evidence after reload", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/idea-incubator");
  const title = "Interactive flashcards for anatomy";
  await page.getByRole("button", {name:`Edit ${title}`}).click();
  await page.getByLabel("Idea title").fill("Anatomy cards");
  await page.getByLabel("Impact:").selectOption("3");
  await page.getByLabel("Effort:").selectOption("1");
  await page.getByLabel("Idea notes").fill("Five student requests");
  await page.getByRole("button", {name:"Save idea"}).click();
  await expect(page.getByLabel("Stage for Anatomy cards")).toHaveValue("Exploring");
  await page.reload();
  await page.getByLabel("Ideas search").fill("Five student requests");
  await expect(page.locator(".idea-incubator-card")).toHaveCount(1);
  await expect(page.locator(".idea-incubator-card")).toContainText("Impact 3/5 · Effort 1/5");
  await expect(page.getByText("Five student requests")).toBeVisible();
});
