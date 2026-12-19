import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("local Git commits, branches and fast-forward merges restore editor files", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  const stage = async () => {
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
    await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  };
  const commit = async (message: string) => {
    await panel.getByLabel("Commit message").fill(message);
    await panel.getByLabel("Author", { exact: true }).fill("Example");
    await panel.getByLabel("Email").fill("example@example.org");
    await panel.getByRole("button", { name: "Commit staged files" }).click();
    await expect(panel.getByRole("status")).toContainText("Committed");
  };
  await stage();
  await commit("Initial");
  await panel.getByLabel("New branch").fill("feature");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out feature");
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "feature.js", content: "export const feature = true;" }))).toMatchObject({ ok: true });
  await panel.getByRole("button", { name: "Refresh working tree" }).click();
  await stage();
  await commit("Feature");
  await panel.getByLabel("Checkout branch").selectOption("main");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out main");
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Fast-forward selected branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Fast-forward merge completed");
});
