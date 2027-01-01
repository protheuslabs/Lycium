import { expect, test, type Page } from "@playwright/test";

// Pick a real date relative to the browser's current month, not the CI wall clock's
// month when this test happened to be written.
async function semesterFixture(page: Page) {
  return page.evaluate(() => {
    const now = new Date();
    const date = (offset: number, day: number) => new Date(now.getFullYear(), now.getMonth() + offset, day, 12);
    const iso = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
    const month = (value: Date) => value.toLocaleDateString([], { month: "long", year: "numeric" });
    return {
      start: iso(date(0, 1)), end: iso(date(5, 15)),
      currentMonth: month(date(0, 1)), eventMonth: month(date(1, 1)), followingMonth: month(date(2, 1)),
      eventLabel: date(1, 12).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }),
    };
  });
}

test("Academic Planner saves semester dates and calendar events", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark"); });
  await page.goto("/Lycium/utilities/academic-planner");
  const planner = page.locator(".academic-planner");
  await expect(page.getByRole("heading", { name: "Academic Planner" })).toBeVisible();
  await expect(planner).toHaveAttribute("aria-busy", "false");
  const dates = await semesterFixture(page);
  await planner.getByRole("button", { name: "Today", exact: true }).click();
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText(dates.currentMonth);
  await planner.getByLabel("Semester start").fill(dates.start);
  await planner.getByLabel("Semester end").fill(dates.end);
  await planner.getByRole("button", { name: "Next month" }).click();
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText(dates.eventMonth);
  await planner.getByRole("button", { name: dates.eventLabel }).click();
  await planner.getByLabel("Event title").fill("Chemistry lecture");
  await planner.getByLabel("Course or category").fill("CHEM 101");
  await planner.getByLabel("Event type").selectOption("class");
  await planner.getByLabel("All day").uncheck();
  await planner.getByLabel("Event start").fill("13:00");
  await planner.getByLabel("Event end").fill("14:00");
  await planner.getByRole("button", { name: "Add event" }).click();
  await expect(planner.locator(".academic-event-list")).toContainText("1:00 PM–2:00 PM");
  await planner.getByRole("button", { name: "Next month" }).click();
  await expect(planner.getByRole("heading", { name: dates.followingMonth })).toBeVisible();
  await planner.getByRole("button", { name: "Previous month" }).click();
  await planner.getByRole("button", { name: dates.eventLabel + ", 1 events" }).click();
  await expect.poll(() => planner.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/academic-planner-dark-${page.viewportSize()?.width}.png`, fullPage: true });
  await page.reload();
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText(dates.eventMonth);
  await expect(planner).toContainText("Chemistry lecture");
  await expect(planner.getByLabel("Semester start")).toHaveValue(dates.start);
  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quick = page.getByRole("dialog", { name: "Quick Tools" });
  await quick.getByRole("textbox", { name: "Search utilities" }).fill("Academic Planner");
  await quick.getByRole("button", { name: "Open Academic Planner" }).click();
  await expect(page.getByRole("dialog", { name: "Academic Planner" }).locator(".academic-planner")).toBeVisible();
  await page.screenshot({ path: `test-results/academic-planner-quick-tools-${page.viewportSize()?.width}.png`, fullPage: true });
  await page.goto("/Lycium/utilities/academic-planner");
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".academic-planner")).toContainText("Chemistry lecture");
  await page.screenshot({ path: `test-results/academic-planner-light-${page.viewportSize()?.width}.png`, fullPage: true });
});

test("Academic Planner tracks degree credits and derives scheduled weekly workload", async ({ page }) => {
  await page.goto("/Lycium/utilities/academic-planner");
  const planner = page.locator(".academic-planner");
  await expect(planner).toHaveAttribute("aria-busy", "false");
  const dates = await semesterFixture(page);
  await planner.getByRole("button", { name: "Today", exact: true }).click();
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText(dates.currentMonth);
  await planner.getByLabel("Degree program").fill("B.S. Biology");
  await planner.getByPlaceholder("Major requirements").fill("Major core");
  await planner.getByRole("button", { name: "Add requirement" }).click();
  await planner.getByLabel("Major core completed credits").fill("12");
  await expect(planner.getByLabel("Degree Planner")).toContainText("12 of 30 credits · 18 remaining");
  await planner.getByLabel("Semester start").fill(dates.start);
  await planner.getByLabel("Semester end").fill(dates.end);
  await planner.getByRole("button", { name: "Next month" }).click();
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText(dates.eventMonth);
  await planner.getByRole("button", { name: dates.eventLabel }).click();
  await planner.getByLabel("Event title").fill("Biology class");
  await planner.getByLabel("Course or category").fill("BIO 101");
  await planner.getByLabel("Event type").selectOption("class");
  await planner.getByLabel("All day").uncheck();
  await planner.getByLabel("Event start").fill("09:00");
  await planner.getByLabel("Event end").fill("10:30");
  await planner.getByRole("button", { name: "Add event" }).click();
  await expect(planner.getByLabel("Study workload")).toContainText("1.5 hours");
  await page.reload();
  await expect(planner.getByLabel("Degree program")).toHaveValue("B.S. Biology");
  await expect(planner.getByLabel("Major core completed credits")).toHaveValue("12");
  await expect(planner.getByLabel("Study workload")).toContainText("1.5 hours");
  await expect.poll(() => planner.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
});


test("Academic Planner hydrates its current browser date after a month boundary", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2032-02-29T12:00:00Z"));
  await page.goto("/Lycium/utilities/academic-planner");
  const planner = page.locator(".academic-planner");
  await expect(planner).toHaveAttribute("aria-busy", "false");
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText("February 2032");
  await expect(planner.getByRole("button", { name: /February 29/, exact: false })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(planner).toHaveAttribute("aria-busy", "false");
  await expect(planner.locator(".academic-calendar-toolbar h2")).toHaveText("February 2032");
  expect(errors.filter(error => /hydration|Minified React error #418/i.test(error))).toEqual([]);
});
