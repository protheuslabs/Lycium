import { expect, test } from "@playwright/test";
import { createCodeStudioArtifact } from "../src/components/Utilities/codeStudioArtifact";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";

test("Code Studio restores opt-in learner work and resets to the original", async ({ page }) => {
  const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
  artifact.permissions.edit = true;
  artifact.persistence = { saveLearnerWork: true };
  const hash = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto(`/Lycium/embed/code-studio/#code=${hash}`);
  const editor = page.locator(".cm-content").first();
  await expect(editor).toBeVisible();
  const original = await editor.innerText();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("<!-- learner edit -->");
  await expect(editor).toContainText("learner edit");
  await page.reload();
  await expect(editor).toContainText("learner edit");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(editor).toHaveText(original, { useInnerText: true });
  await page.reload();
  await expect(editor).toHaveText(original, { useInnerText: true });
});
