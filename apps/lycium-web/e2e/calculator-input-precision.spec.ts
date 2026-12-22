import { expect, test, type Locator, type Page } from "@playwright/test";

async function openQuickCalculator(page: Page, name: string) {
  const trigger = page.getByRole("button", { name: "Quick Tools", exact: true });
  await expect.poll(async () => {
    await page.evaluate(() => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId: "calculator-test", email: "calculator@example.test",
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

const checks: Record<string, { name: string; run: (tool: Locator) => Promise<void> }> = {
  "compound-interest": { name: "Compound Interest Calculator", run: async tool => {
    const rate = tool.getByRole("spinbutton", { name: "Annual interest rate (%)", exact: true });
    await rate.fill("");
    await expect(tool.getByRole("alert")).toContainText("Enter a balance");
    await expect(tool.getByRole("img", { name: /Projected balance/ })).toHaveCount(0);
    await tool.getByRole("spinbutton", { name: "Years", exact: true }).fill("1");
    await rate.fill("0");
    await expect(tool.getByRole("status").filter({ hasText: "$2,200.00" })).toBeVisible();
    await rate.fill("1e-14");
    await expect(tool.getByRole("status").filter({ hasText: "$2,200.00" })).toBeVisible();
  } },
  "loan-calculator": { name: "Loan Calculator", run: async tool => {
    const rate = tool.getByRole("spinbutton", { name: "Annual interest rate (%)", exact: true });
    await rate.fill("");
    await expect(tool.getByRole("alert")).toContainText("Enter a principal");
    await tool.getByRole("spinbutton", { name: "Loan principal ($)", exact: true }).fill("1200");
    await tool.getByRole("spinbutton", { name: "Term (months)", exact: true }).fill("12");
    await rate.fill("0");
    await expect(tool.getByRole("status").filter({ hasText: "$100.00 / month" })).toBeVisible();
    await rate.fill("1e-14");
    await expect(tool.getByRole("status").filter({ hasText: "$100.00 / month" })).toBeVisible();
    await expect(tool.getByText("Amortization schedule (12 payments)")).toBeVisible();
  } },
  "fraction-calculator": { name: "Fraction Calculator", run: async tool => {
    const first = tool.getByRole("textbox", { name: "First fraction" });
    await first.fill("−1 3⁄4");
    await tool.getByRole("textbox", { name: "Second fraction" }).fill("0.75");
    await expect(tool.getByRole("status").filter({ hasText: "−1 = -1" })).toBeVisible();
    await first.fill("0.125");
    await expect(tool.getByRole("status").filter({ hasText: "7/8 = 0.875" })).toBeVisible();
  } },
  "scientific-notation": { name: "Scientific Notation Converter", run: async tool => {
    const input = tool.getByRole("textbox", { name: "Number", exact: true });
    await input.fill("−4.2 × 10⁻⁴");
    await expect(tool.getByText("-0.00042", { exact: true }).first()).toBeVisible();
    await input.fill("9.9999999996");
    await expect(tool.getByText("1 × 10¹", { exact: true })).toBeVisible();
    await expect(tool.getByText(/the exponent is 1/)).toBeVisible();
  } },
  "percentage-calculator": { name: "Percentage Calculator", run: async tool => {
    const base = tool.getByLabel("Base value", { exact: true });
    await base.fill("");
    await expect(tool.getByRole("alert")).toHaveText("Enter the base value.");
    await base.fill("0");
    await expect(tool.locator(".utility-chem-result output")).toHaveText("0");
  } },
  "quadratic-solver": { name: "Quadratic Equation Solver", run: async tool => {
    await tool.getByLabel("a", { exact: true }).fill("2");
    await tool.getByLabel("b", { exact: true }).fill("-6");
    await tool.getByLabel("c", { exact: true }).fill("4");
    await expect(tool.getByText("Two real roots separated by 1 along the x-axis.")).toBeVisible();
    await tool.getByLabel("a", { exact: true }).fill("");
    await expect(tool.getByRole("alert")).toHaveText("Enter coefficient a.");
  } },
  "significant-figures": { name: "Significant Figures Calculator", run: async tool => {
    await tool.getByLabel("Operation").selectOption("+");
    await tool.getByLabel("First value", { exact: true }).fill("1.2 ");
    await tool.getByLabel("Second value", { exact: true }).fill("2.34");
    await expect(tool.locator(".utility-chem-result output")).toHaveText("3.5");
  } },
  "final-exam-grade-calculator": { name: "Final Exam Grade Calculator", run: async tool => {
    const target = tool.getByRole("textbox", { name: "Target course grade (%)", exact: true });
    await target.fill("");
    await expect(tool.getByRole("alert")).toContainText("Enter your target");
    await expect(tool.getByRole("table")).toHaveCount(0);
    await tool.getByRole("textbox", { name: "Current grade on completed work (%)" }).fill("90");
    await tool.getByRole("textbox", { name: "Completed course weight (%)" }).fill("71");
    await tool.getByRole("textbox", { name: "Final exam weight (%)" }).fill("29");
    await target.fill("92.9");
    await expect(tool.getByRole("status").filter({ hasText: /^100% needed$/ })).toBeVisible();
    await target.fill("92.9001");
    await expect(tool.getByText(/More than 100% needed/)).toBeVisible();
  } },
};

for (const [id, { name, run }] of Object.entries(checks)) {
  test(`${name} accepts precise input in standalone and Quick Tools`, async ({ page }, info) => {
    await page.addInitScript(mode => localStorage.setItem("lycium-theme-mode", mode), info.project.name === "mobile-chrome" ? "dark" : "light");
    await page.goto(`/Lycium/utilities/${id}`, { waitUntil: "networkidle" });
    await run(page.locator("#main-content"));
    await run(await openQuickCalculator(page, name));
  });
}
