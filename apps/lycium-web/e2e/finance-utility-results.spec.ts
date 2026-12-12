import { expect, test, type Page } from "@playwright/test";

async function openQuickTool(page: Page, name: string) {
  // Quick Tools is account-only. Use a synthetic, browser-local session
  // as in the catalog workflow tests; this does not contact an auth service.
  const trigger = page.getByRole("button", { name: "Quick Tools", exact: true });
  await expect.poll(async () => {
    await page.evaluate(() => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId: "finance-test", email: "finance@example.test",
        accessToken: "test", refreshToken: "test", expiresAt: Date.now() + 3_600_000,
      }));
      window.dispatchEvent(new Event("lycium:supabase-course-session-changed"));
    });
    return trigger.isVisible();
  }).toBe(true);
  await trigger.click();
  await page.getByRole("textbox", { name: "Search utilities" }).fill(name);
  await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
  return page.getByRole("dialog", { name });
}

test("break-even matches revenue to the whole sale target", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto("/Lycium/utilities/break-even-calculator");
  const fixed = page.getByRole("spinbutton", { name: "Fixed costs ($)", exact: true });
  await fixed.fill("1000");
  await page.getByRole("spinbutton", { name: "Selling price per unit ($)", exact: true }).fill("10");
  await page.getByRole("spinbutton", { name: "Variable cost per unit ($)", exact: true }).fill("4");
  const result = page.getByRole("status");
  const chart = page.getByRole("img", { name: /^Revenue and total costs\./ });
  await expect(result.filter({ hasText: "167 units" })).toBeVisible();
  await expect(page.getByText("Revenue at whole-unit target: $1,670.00 · Contribution per unit: $6.00")).toBeVisible();
  await expect(chart).toBeVisible();
  await fixed.fill("");
  await expect(result.filter({ hasText: "Enter all three amounts" })).toBeVisible();
  await expect(chart).toHaveCount(0);
  await fixed.fill("0");
  await expect(result.filter({ hasText: "0 units" })).toBeVisible();
  const tool = await openQuickTool(page, "Break-even Calculator");
  await tool.getByRole("spinbutton", { name: "Fixed costs ($)", exact: true }).fill("");
  await expect(tool.getByRole("status")).toContainText("Enter all three amounts");
  await expect(tool.getByRole("img", { name: /^Revenue and total costs\./ })).toHaveCount(0);
});

test("margin and target price wait for entered values but accept explicit zero", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
  await page.goto("/Lycium/utilities/profit-margin-calculator");
  await page.getByRole("spinbutton", { name: "Cost ($)", exact: true }).fill("");
  await expect(page.getByRole("status").filter({ hasText: "Enter revenue and cost" })).toBeVisible();
  const tool = await openQuickTool(page, "Profit Margin and Markup Calculator");
  const cost = tool.getByRole("spinbutton", { name: "Cost ($)", exact: true });
  const result = tool.getByRole("status");
  await expect(result).toContainText("Margin 20.00%");
  await cost.fill("");
  await expect(result).toHaveText("Enter revenue and cost to calculate margin.");
  await cost.fill("0");
  await expect(result).toContainText("Margin 100.00%");
  await cost.fill("100");
  await tool.getByRole("combobox", { name: "Calculation" }).selectOption("target");
  const target = tool.getByRole("spinbutton", { name: "Target margin (%)", exact: true });
  await expect(result).toContainText("$125.00");
  await target.fill("");
  await expect(result).toHaveText("Enter cost and target margin to calculate price.");
  await target.fill("0");
  await expect(result).toContainText("Required price $100.00");
});
