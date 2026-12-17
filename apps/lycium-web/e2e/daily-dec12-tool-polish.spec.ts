import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

const checks: Record<string, (tool: Locator) => Promise<void>> = {
  "random-picker": async tool => {
    await tool.getByRole("textbox", {name:/Entries/}).fill(Array.from({length:25},(_,i)=>"Entry "+(i+1)).join("\n"));
    await expect(tool.getByText(/all 25 entries remain eligible/)).toBeVisible();
    await expect(tool.getByRole("img",{name:/Selection wheel/})).toHaveCount(0);
    await tool.getByRole("checkbox",{name:/without replacement/}).check();
    await tool.getByRole("button",{name:"Pick randomly"}).click();
    await tool.getByRole("button",{name:"Pick randomly"}).click();
    await tool.getByText("Draw history (2)",{exact:true}).click();
    const history=await tool.locator("details li").allTextContents();
    expect(new Set(history).size).toBe(2);
    await tool.getByRole("button",{name:"Reset pool"}).click();
    await expect(tool.getByText(/Draw history/)).toHaveCount(0);
  },
  "expense-splitter": async tool => {
    await tool.getByRole("textbox",{name:"New roommate or friend name"}).fill("Taylor");
    await tool.getByRole("button",{name:"Add person"}).click();
    await expect(tool.getByRole("checkbox",{name:"Taylor"})).toBeChecked();
    await tool.getByRole("textbox",{name:"Expense description"}).fill("Train");
    await tool.getByRole("textbox",{name:"Expense amount"}).fill("24");
    for (const box of await tool.getByRole("checkbox").all()) await box.uncheck();
    await tool.getByRole("button",{name:"Add expense"}).click();
    await expect(tool.getByRole("alert")).toHaveText("Select at least one person to split this expense.");
    await expect(tool.getByText("Train",{exact:true})).toHaveCount(0);
    await tool.getByRole("checkbox",{name:"Taylor"}).check();
    await tool.getByRole("button",{name:"Add expense"}).click();
    await expect(tool.getByText("Train",{exact:true})).toBeVisible();
  },
  "subscription-budget": async tool => {
    await tool.getByRole("button",{name:"Edit Unused Cloud Storage"}).click();
    await tool.getByRole("textbox",{name:"Cost ($)"}).fill("18");
    await tool.getByRole("button",{name:"Save subscription"}).click();
    const row=tool.locator(".utility-list-row").filter({hasText:"Unused Cloud Storage"});
    await expect(row).toContainText("$18.00");
    await expect(row.getByRole("button",{name:"Cut"})).toHaveAttribute("aria-pressed","false");
    const removes=tool.getByRole("button",{name:/^Remove /});
    while (await removes.count()) await removes.first().click();
    await expect(tool.getByText(/No subscriptions yet/)).toBeVisible();
  },
  "timezone-overlap": async tool => {
    const date=tool.getByRole("textbox",{name:"Meeting date (UTC)"}).or(tool.locator('input[type="date"]'));
    await date.fill("2026-12-12");
    await expect(tool.getByText(/eligible hourly start time/).first()).toBeVisible();
    await expect(tool.getByText(/Europe\/London\)/).first()).toBeVisible();
    const hour=tool.getByRole("spinbutton",{name:/Availability start hour for Alex/});
    await hour.fill("");
    await expect(tool.getByRole("alert")).toContainText("whole availability hours");
    await expect(tool.getByText(/eligible hourly start time/)).toHaveCount(0);
    await hour.fill("9");
    await expect(tool.getByRole("alert")).toHaveCount(0);
    const endHour=tool.getByRole("spinbutton",{name:/Availability end hour for Alex/});
    await endHour.fill("24");
    await expect(tool.getByRole("alert")).toContainText("whole availability hours");
    await endHour.fill("20");
    await expect(tool.getByRole("alert")).toHaveCount(0);
    await expect(tool.getByText(/eligible hourly start time/).first()).toBeVisible();
  },
  "text-diff": async tool => {
    await tool.getByRole("textbox",{name:"Original text"}).fill("Alpha\nBeta\nGamma");
    await tool.getByRole("textbox",{name:"Modified text"}).fill("Inserted\nAlpha\nGamma");
    await expect(tool.getByText("1 added · 1 removed",{exact:true})).toBeVisible();
    await expect(tool.locator(".text-diff-row.is-unchanged")).toHaveCount(2);
    await expect(tool.locator(".text-diff-row.is-unchanged")).toHaveText([/Alpha/, /Gamma/]);
    await tool.getByRole("checkbox",{name:"Show changes only"}).check();
    await expect(tool.locator(".text-diff-row.is-unchanged")).toHaveCount(0);
    await expect(tool.getByText("Inserted",{exact:true})).toBeVisible();
  },
};

for (const [name, check] of Object.entries(checks)) {
  test(`standalone ${name} verifies the corrected workflow`, async ({page}, info) => {
    await page.addInitScript(dark => localStorage.setItem("lycium-theme-mode", dark ? "dark" : "light"), info.project.name === "mobile-chrome");
    await page.goto(`/Lycium/utilities/${name}/`);
    await check(page.locator(".utility-page-workspace"));
    if (name === "subscription-budget") {
      await page.reload();
      await expect(page.getByText(/No subscriptions yet/)).toBeVisible();
    }
  });
}

const names: Record<string,string> = {
  "random-picker":"Random Picker", "expense-splitter":"Group Expense Splitter",
  "subscription-budget":"Subscription and Work-Hours Audit", "timezone-overlap":"Timezone Overlap Finder",
  "text-diff":"Text Diff Checker",
};
for (const [id, check] of Object.entries(checks)) {
  test(`Quick Tools ${id} verifies the corrected workflow`, async ({page}, info) => {
    await page.addInitScript(dark => {
      localStorage.setItem("lycium-theme-mode", dark ? "dark" : "light");
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId: "tool-test", email: "tool@example.test", accessToken: "test", refreshToken: "test", expiresAt: Date.now()+3_600_000,
      }));
    }, info.project.name === "mobile-chrome");
    await page.goto("/Lycium/catalog/");
    const quickTools = page.getByRole("button",{name:"Quick Tools",exact:true});
    await expect.poll(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event("lycium:supabase-course-session-changed")));
      return quickTools.count();
    }).toBe(1);
    await quickTools.click();
    await page.getByRole("textbox",{name:"Search utilities"}).fill(names[id]!);
    await page.getByRole("button",{name:`Open ${names[id]}`,exact:true}).click();
    await check(page.getByRole("dialog",{name:names[id],exact:true}));
  });
}
