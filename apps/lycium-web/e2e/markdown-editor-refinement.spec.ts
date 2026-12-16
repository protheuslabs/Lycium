import { expect, test } from "@playwright/test";

test("Markdown Editor renders safe formatted preview and switches panes on mobile", async ({ page }) => {
  await page.goto("/Lycium/utilities/markdown-editor");
  const source = page.getByRole("textbox", { name: "Markdown input" });
  const preview = page.getByLabel("Markdown preview");
  await source.fill(`# Lab notes\n\n- **Energy is conserved**\n- Use \`E = mc^2\`\n\n[unsafe](javascript:alert(1))\n\n<script>window.__lyciumMarkdownXss = true</script>`);

  await expect(preview.locator("h1")).toHaveText("Lab notes");
  await expect(preview.locator("li").first()).toContainText("Energy is conserved");
  await expect(preview.locator("code")).toContainText("E = mc^2");
  await expect(preview.locator("script")).toHaveCount(0);
  await expect(preview.locator("a")).not.toHaveAttribute("href", /javascript:/i);
  expect(await page.evaluate(() => (window as Window & { __lyciumMarkdownXss?: boolean }).__lyciumMarkdownXss)).toBeUndefined();

  if (await page.evaluate(() => document.documentElement.clientWidth <= 700)) {
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(preview).toBeVisible();
    await expect(source).toBeHidden();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(source).toBeVisible();
  } else {
    await expect(source).toBeVisible();
    await expect(preview).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
});
