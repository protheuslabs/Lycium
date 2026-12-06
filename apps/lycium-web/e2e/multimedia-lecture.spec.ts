import { expect, test } from "@playwright/test";

const courseSlug = "general-chemistry-i-atomic-identity-and-reaction-stoichiometry-general-chemistry-artifact-production-sample";

async function openSection(page: import("@playwright/test").Page, label: RegExp) {
  const section = page.getByRole("button", { name: label });
  if (!(await section.isVisible())) {
    await page.getByRole("button", { name: "Course outline", exact: true }).click();
  }
  await section.click();
}

test("artifact-first chemistry instruction and nested Atom Studio activity render responsively", async ({ page }) => {
  await page.goto(`/Lycium/courses/${courseSlug}`);
  await page.getByRole("button", { name: "Start course" }).click();
  await openSection(page, /1\.1 Atomic identity and subatomic particles/);

  const lecture = page.frameLocator('iframe[title="Lecture: Atomic identity and subatomic particles"]');
  await expect(page.locator('iframe[title="Lecture: Atomic identity and subatomic particles"]')).toHaveAttribute("src", /\/Lycium\/embed\/slideshow\?layout=responsive/);
  await expect(page.locator(".content-view--artifact")).toBeVisible();
  const initialViewportWidth = page.viewportSize()?.width ?? 1280;
  const initialArtifactWidth = await page.locator(".content-view--artifact").evaluate(node => node.getBoundingClientRect().width);
  if (initialViewportWidth >= 760) expect(initialArtifactWidth).toBeGreaterThan(760);
  else expect(initialArtifactWidth).toBeGreaterThan(initialViewportWidth * 0.75);
  await expect(lecture.getByRole("region", { name: "Atomic Identity, Isotopes, and Ions presentation" })).toBeVisible();
  await expect(lecture.getByRole("heading", { name: "Atomic Identity, Isotopes, and Ions" })).toBeVisible();
  await expect(lecture.getByLabel(/Transcript for A count that identifies an element/)).toContainText("number of protons in its nucleus");
  expect(await lecture.locator(".course-slideshow-transcript").evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(16);
  expect(await lecture.getByRole("button", { name: "Next slide" }).evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
  await lecture.getByLabel("Choose slide").selectOption({ label: "3. Carbon-12 and carbon-14" });
  await expect(lecture.getByRole("img", { name: /Carbon-12 and carbon-14/ })).toBeVisible();

  await openSection(page, /1\.5 Practice assignment: Build and explain carbon-14/);
  const assignment = page.frameLocator('iframe[title="Practice assignment: Build and explain carbon-14"]');
  await expect(assignment.getByRole("heading", { name: "Practice: Build and explain carbon-14" })).toBeVisible();
  await expect(assignment.getByText("Ungraded assignment")).toBeVisible();
  await assignment.locator(".assessment-embedded-shell").evaluate(element => element.scrollTo(0, element.scrollHeight));

  const atom = assignment.frameLocator('iframe[title="Atom Studio practical assessment"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await expect(atom.getByRole("button", { name: "Add neutron" })).toBeVisible();
  await atom.getByRole("button", { name: "Add neutron" }).click();
  await expect(atom.locator(".atom-count-controls")).toContainText("7");

  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport + 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await openSection(page, /1\.1 Atomic identity and subatomic particles/);
  await expect(page.locator(".content-view--artifact")).toBeVisible();
  const mobileDimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(mobileDimensions.scroll).toBeLessThanOrEqual(mobileDimensions.viewport + 1);
  await expect(lecture.getByLabel(/Transcript for A count that identifies an element/)).toBeVisible();
});
