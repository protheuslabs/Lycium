import { expect, test } from "@playwright/test";
test("reference-driven snippet editing remains usable in dark Quick Tools", async ({page}, info)=>{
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
  await page.getByRole("textbox",{name:"Search utilities"}).fill("Text Expander");
  await page.getByRole("button",{name:"Open Text Expander",exact:true}).click();
  const tool=page.getByRole("dialog",{name:"Text Expander",exact:true});
  await tool.getByRole("button",{name:"Edit Polite Professor Email"}).click();
  await tool.getByLabel("Snippet title").fill("Quick email");
  await tool.getByRole("button",{name:"Update Snippet"}).click();
  await expect(tool.getByText("Quick email",{exact:true})).toBeVisible();
  await expect.poll(()=>tool.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await tool.screenshot({path:info.outputPath("text-expander-quick.png")});
});
