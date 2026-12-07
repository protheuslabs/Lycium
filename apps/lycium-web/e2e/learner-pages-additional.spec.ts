import { preparePage } from "./learner-pages-fixtures";
import { expect,test } from "@playwright/test";
import { openSiteSettings } from "./fixtures/siteNavigation";
import { completedTitle,freshTitle } from "./learner-pages-fixtures";


test.beforeEach(preparePage);

test("course fit and outcomes are inspectable without entering a lesson", async ({ page }, info) => {
  await page.goto("/Lycium/");
  await page.evaluate(() => {
    const courses = JSON.parse(localStorage.getItem("lycium-local-course-drafts")!);
    const course = courses.find((item: { key: string }) => item.key === "fresh");
    course.data.difficultyLevel = "Introductory";
    course.data.estimatedMinutes = 45;
    course.data.metadata.courseTemplate = {
      learningOutcomes: [
        { outcome: "Distinguish a supported explanation from an unsupported claim." },
        { outcome: "Apply a method to a new example and explain the result." },
        { outcome: "Evaluate a conclusion using relevant evidence." },
        { outcome: "Communicate a reasoned solution clearly." },
      ],
      description: "Private instruction: write a lesson about this.",
    };
    course.data.modules.push({ id: "practice", title: "Module 2: Practice and reflection", sections: [
      { id: "quiz", title: "Check your understanding", content: [{ type: "quiz", questions: [] }] },
      { id: "project", title: "Independent investigation", content: [{ type: "project", instructions: "Complete an investigation." }] },
    ] });
    localStorage.setItem("lycium-local-course-drafts", JSON.stringify(courses));
  });
  await page.goto("/Lycium/catalog");
  await page.getByRole("button", { name: `Open ${freshTitle}`, exact: true }).click();
  const outcomes = page.getByRole("region", { name: "What you'll learn", exact: true });
  await expect(outcomes.getByRole("listitem")).toHaveCount(4);
  await expect(page.locator(".overview-facts")).toContainText("~45 min");
  await expect(page.locator(".overview-facts")).toContainText("1 quiz · 1 project");
  await expect(page.locator(".overview-facts")).toContainText("Introductory");
  await expect(page.getByText("Private instruction:", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all", exact: true }).click();
  await expect(page.locator(".overview-module[open]")).toHaveCount(2);
  await page.getByRole("button", { name: "Collapse all", exact: true }).click();
  await expect(page.locator(".overview-module[open]")).toHaveCount(0);
  await page.getByRole("link", { name: "Curriculum", exact: true }).click();
  await expect(page).toHaveURL(/#curriculum$/);
  expect(await page.evaluate(() => localStorage.getItem("lycium-progress-fresh"))).toBeNull();
  for (const theme of ["light", "dark"]) {
    await page.evaluate((mode) => localStorage.setItem("lycium-theme-mode", mode), theme);
    await page.reload();
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator(".learner-page-shell").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      if (width === 390 || width === 1280) await page.screenshot({ path: info.outputPath(`course-fit-${theme}-${width}.png`) });
    }
  }
});

test("site search opens shareable catalog results and supports a second search", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/Lycium/my-learning");
  const header = page.locator(".top-bar");
  await expect(page.locator(".top-bar-inner")).toHaveCSS("padding-left", "16px");
  await expect(page.locator(".my-learning")).toHaveCSS("padding-left", "24px");
  const canvasColor = await page.locator("html").evaluate((element) => getComputedStyle(element).getPropertyValue("--lycium-color-canvas").trim());
  const resolvedCanvasColor = await page.evaluate((color) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = color;
    document.body.append(probe);
    const resolved = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return resolved;
  }, canvasColor);
  await expect(header).toHaveCSS("background-color", resolvedCanvasColor);
  await expect(header.locator(".site-search")).toHaveCSS("border-radius", "999px");
  await expect(page.locator(".top-bar-search")).toHaveCSS("max-width", "none");
  await header.getByRole("searchbox", { name: "Search all courses", exact: true }).fill(completedTitle);
  await header.getByRole("button", { name: "Submit course search", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\?q=/);
  await expect(page.getByRole("searchbox", { name: "Search courses", exact: true })).toHaveValue(completedTitle);
  await expect(page.locator(".catalog-query-field")).toHaveCSS("border-radius", "999px");
  await expect(page.locator(".catalog-query-field")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator(".catalog-query-field input")).toHaveCSS("height", "44px");
  await expect(page.locator(".course-tile")).toHaveCount(1);
  await expect(page.locator(".course-tile")).toContainText(completedTitle);
  await page.reload();
  await expect(page.locator(".course-tile")).toHaveCount(1);
  await header.getByRole("searchbox", { name: "Search all courses", exact: true }).fill(freshTitle);
  await header.getByRole("button", { name: "Submit course search", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search courses", exact: true })).toHaveValue(freshTitle);
  await expect(page.locator(".course-tile")).toHaveCount(1);
  await expect(page.locator(".course-tile")).toContainText(freshTitle);
});

test("settings uses the utility disclosure", async ({ page }, info) => {
  await page.goto("/Lycium/");
  await expect(page.getByRole("button", { name: "Log in", exact: true })).toBeVisible();
  const trigger = page.getByRole("button", { name: "More options", exact: true });
  const options = page.getByRole("navigation", { name: "Site options", exact: true });
  await expect(options).not.toBeVisible();
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(options.getByRole("link", { name: "Studio", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.screenshot({ path: info.outputPath("login-and-settings.png") });
  await page.mouse.click(2, 700);
  await expect(options).not.toBeVisible();
  await openSiteSettings(page);
  await expect(options).not.toBeVisible();
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close Settings", exact: true }).click();
  await expect(trigger).toBeFocused();
});

test("mobile navigation and search dialogs dismiss and restore focus", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/Lycium/");
  const trigger = page.getByRole("button", { name: "Open navigation", exact: true });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Navigation", exact: true });
  await expect(menu.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
  await expect(page.locator(".top-bar-title")).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(2, 700);
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.screenshot({ path: info.outputPath("mobile-navigation.png") });
  await menu.getByRole("link", { name: "My Learning", exact: true }).click();
  await expect(page).toHaveURL(/\/my-learning$/);
  await expect(menu).not.toBeVisible();
  const searchTrigger = page.getByRole("button", { name: "Search courses", exact: true });
  await searchTrigger.click();
  const search = page.getByRole("dialog", { name: "Find a course", exact: true });
  await expect(search.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(searchTrigger).toBeFocused();
  await searchTrigger.click();
  await search.getByRole("searchbox").fill(completedTitle);
  await search.getByRole("button", { name: "Submit course search", exact: true }).click();
  await expect(page.locator(".course-tile")).toHaveCount(1);
  await expect(page.locator(".course-tile")).toContainText(completedTitle);
});

test("site chrome reflows and the footer exposes real destinations", async ({ page }, info) => {
  await page.goto("/Lycium/");
  const footer = page.getByRole("contentinfo", { name: "Site footer", exact: true });
  await expect(footer.getByRole("navigation", { name: "Learn", exact: true })).toBeAttached();
  await expect(footer.getByRole("link", { name: "Lycium GitHub repository", exact: true })).toHaveAttribute("rel", "noopener noreferrer");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((mode) => localStorage.setItem("lycium-theme-mode", mode), theme);
    await page.reload();
    for (const width of [320, 390, 768, 900, 1024, 1101, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator(".top-bar").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      expect(await footer.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      await expect(page.locator(".top-bar-inner")).toHaveCSS("padding-left", "16px");
      await expect(page.locator(".top-bar-inner")).toHaveCSS("max-width", "none");
      const gutter = width > 700 ? "24px" : "16px";
      for (const container of [".catalog-footer-inner", ".learner-hero-content"]) {
        await expect(page.locator(container)).toHaveCSS("padding-left", gutter);
        await expect(page.locator(container)).toHaveCSS("max-width", "1344px");
      }
      const pieces = page.locator(".top-bar-title, .top-bar-navigation, .top-bar-search, .top-bar-actions");
      const boxes = await pieces.evaluateAll((elements) => elements.filter((element) => getComputedStyle(element).display !== "none").map((element) => {
        const box = element.getBoundingClientRect(); return { left: box.left, right: box.right };
      }));
      for (let index = 1; index < boxes.length; index += 1) expect(boxes[index].left).toBeGreaterThanOrEqual(boxes[index - 1].right);
      if (width === 390 || width === 1280) {
        await page.screenshot({ path: info.outputPath(`header-${theme}-${width}.png`) });
        await footer.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath(`footer-${theme}-${width}.png`) });
        await page.locator(".learner-home h1").scrollIntoViewIfNeeded();
      }
    }
  }
  await footer.getByRole("link", { name: "Privacy Policy", exact: true }).click();
  await expect(page).toHaveURL(/\/legal\/privacy$/);
  await expect(page.locator("#main-content")).toBeVisible();
});
