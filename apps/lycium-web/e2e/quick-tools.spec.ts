import { expect, test } from "@playwright/test";

test("Quick Tools runs a utility without leaving the current workspace", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
  await page.goto("/Lycium/tools/molecule/");
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("dark");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  await page.getByRole("button", { name: "Open Scientific Calculator", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Scientific Calculator" });
  const dialogBox = await dialog.boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(viewport.width);
  expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(viewport.height);
  await page.getByRole("textbox", { name: "Calculator expression" }).fill("2^3 + sqrt(16)");
  await page.getByRole("button", { name: "Equals", exact: true }).click();
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("12");
  await page.getByRole("button", { name: "AC", exact: true }).click();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await page.getByRole("button", { name: "+", exact: true }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByRole("button", { name: "Equals", exact: true }).click();
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("3");
  await expect(page).toHaveURL(/\/Lycium\/tools\/molecule\/?$/);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Quick Tools" })).toBeFocused();
});

test("standalone utility routes accept direct links and prefilled input", async ({ page }) => {
  await page.goto("/Lycium/utilities/scientific-calculator?value=sin%2830%29");
  await expect(page.getByRole("heading", { name: "Scientific Calculator" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quick Tools" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Calculator expression" })).toHaveValue("sin(30)");
  await expect(page.getByText("Calculator expression", { exact: true })).not.toBeVisible();
  if ((page.viewportSize()?.width ?? 0) > 900) await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  else await expect(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "More tools like this" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse all tools" })).toBeVisible();
  const equalsKey = page.getByRole("button", { name: "Equals", exact: true });
  await expect(equalsKey).toHaveCSS("grid-row", "4 / span 4");
  expect(await page.locator(".utility-calculator-display > input").evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(16);
  await page.getByRole("button", { name: "Equals", exact: true }).click();
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("0.5");
  expect(await page.locator(".utility-calculator-answer output").evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(24);
  await page.getByRole("button", { name: "AC" }).click();
  await page.getByRole("button", { name: "sin" }).click();
  await page.getByRole("button", { name: "3", exact: true }).click();
  await page.getByRole("button", { name: "0", exact: true }).click();
  await page.getByRole("button", { name: ")", exact: true }).click();
  await page.getByRole("button", { name: "Equals", exact: true }).click();
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("0.5");
  await page.getByRole("button", { name: "AC" }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "%", exact: true }).click();
  await page.getByRole("button", { name: "Equals", exact: true }).click();
  await expect(page.locator(".utility-calculator-answer output")).toHaveText("0.25");
});

test("standalone utilities and Studios share a secure open-in-new-tab action", async ({ page }) => {
  await page.goto("/Lycium/utilities/ohms-law");
  const utilityLink = page.getByRole("link", { name: "Open Ohm’s Law Calculator in a new tab" });
  await expect(utilityLink).toHaveAttribute("target", "_blank");
  await expect(utilityLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(utilityLink).toHaveAttribute("href", /\/utilities\/ohms-law\?standalone=1$/);

  await page.goto("/Lycium/tools/atom");
  const studioLink = page.getByRole("link", { name: "Open Atom Studio in a new tab" });
  await expect(studioLink).toHaveAttribute("target", "_blank");
  await expect(studioLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(studioLink).toHaveAttribute("href", /\/tools\/atom\?standalone=1$/);

  await page.goto("/Lycium/tools/atom/embed");
  await expect(page.getByRole("link", { name: /Open Atom Studio in a new tab/ })).toHaveCount(0);
});

test("Quick Tools offers its standalone utility in a new tab", async ({ page }) => {
  await page.goto("/Lycium/tools/molecule/");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  await page.getByRole("button", { name: "Open Scientific Calculator", exact: true }).click();
  const standaloneLink = page.getByRole("link", { name: "Open Scientific Calculator in a new tab" });
  await expect(standaloneLink).toHaveAttribute("target", "_blank");
  await expect(standaloneLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(standaloneLink).toHaveAttribute("href", /\/utilities\/scientific-calculator\?standalone=1$/);
});

test("engineering utilities are discoverable in the Tools directory", async ({ page }) => {
  await page.goto("/Lycium/tools/");
  const engineering = page.getByRole("region", { name: "Engineering" });
  await expect(engineering).toBeVisible();
  for (const route of ["electrical-power", "ohms-law", "resistor-color-code", "resistance-calculator", "voltage-divider", "kinematics-calculator", "torque-calculator", "stress-strain-calculator", "reynolds-number"]) {
    await expect(engineering.locator(`a[href="/Lycium/utilities/${route}"]`)).toHaveCount(1);
  }
  const business = page.getByRole("region", { name: "Business & Finance" });
  for (const route of ["break-even-calculator", "compound-interest", "loan-calculator", "net-present-value", "profit-margin-calculator"]) {
    await expect(business.locator(`a[href="/Lycium/utilities/${route}"]`)).toHaveCount(1);
  }
  const study = page.locator("main");
  for (const route of ["citation-formatter", "final-exam-grade-calculator", "gpa-calculator", "pomodoro-timer", "random-picker", "reading-time-estimator", "weighted-grade-calculator", "word-counter"]) {
    await expect(study.locator(`a[href="/Lycium/utilities/${route}"]`)).toHaveCount(1);
  }
});

test("element lookup reuses periodic-table element data", async ({ page }) => {
  await page.goto("/Lycium/utilities/element-lookup?q=Na");
  await expect(page.getByRole("heading", { name: "Element Lookup" })).toBeVisible();
  await expect(page.locator(".utility-element-card")).toContainText("Sodium");
  await expect(page.locator(".utility-element-card")).toContainText("Atomic number 11");
  await expect(page.locator(".utility-element-card .periodic-element-tile")).not.toContainText("22.99");
  await expect(page.locator(".utility-element-card")).toContainText("Atomic weight 22.9897693 u");
});

test("Quick Tools customization persists an explicit pin order", async ({ page }) => {
  await page.goto("/Lycium/tools/molecule/");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  await page.getByRole("button", { name: "Customize" }).click();
  const preferences = page.getByRole("group", { name: "Pin and order utilities" });
  await preferences.getByLabel("Scientific Calculator").check();
  await preferences.getByLabel("Unit Converter").check();
  await preferences.getByRole("button", { name: "Move Unit Converter up" }).click();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-quick-tools-preferences-v1") ?? "{}"));
  expect(stored.pinnedIds).toEqual(["unit-converter", "scientific-calculator"]);
});

test("unit converter lets either quantity be edited and shows its conversion factor", async ({ page }) => {
  await page.goto("/Lycium/utilities/unit-converter?value=1000&category=length");
  await expect(page.getByRole("spinbutton", { name: "Value to convert" })).toHaveValue("1000");
  await expect(page.getByRole("spinbutton", { name: "Converted value" })).toHaveValue("1");
  await expect(page.getByText("1 m = 0.001 km")).toBeVisible();
  await page.getByRole("spinbutton", { name: "Converted value" }).fill("2");
  await expect(page.getByRole("spinbutton", { name: "Value to convert" })).toHaveValue("2000");
  await page.getByLabel("Measurement").selectOption("temperature");
  await expect(page.getByRole("region", { name: "Recent conversion pairs" }).getByRole("button").first()).toBeVisible();
  await page.getByRole("region", { name: "Recent conversion pairs" }).getByRole("button", { name: /kilometer/i }).click();
  await expect(page.getByLabel("Measurement")).toHaveValue("length");
  await page.reload();
  await expect(page.getByRole("region", { name: "Recent conversion pairs" }).getByRole("button", { name: /kilometer/i })).toBeVisible();
});
