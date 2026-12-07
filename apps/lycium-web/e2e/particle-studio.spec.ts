import { expect, test } from "@playwright/test";

test("standalone Particle Studio creates, edits, plays, saves, and reloads an experiment", async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/tools/particle");
  await expect(page.getByRole("heading", { name: "Create an experiment" })).toBeVisible();
  await page.getByRole("button", { name: /Diffusion/ }).click();
  await expect(page.locator(".particle-studio[data-mode=standalone]")).toBeVisible();
  await expect(page.locator('canvas[aria-label^="Two dimensional hard-particle gas simulation"]')).toBeVisible();
  await expect(page.getByLabel("Live measurements")).toContainText("110 particles");

  await page.getByRole("spinbutton", { name: "Count" }).first().fill("60");
  await page.getByRole("button", { name: "Reset simulation" }).click();
  await expect(page.getByLabel("Live measurements")).toContainText("115 particles");
  await page.getByRole("button", { name: "Play simulation" }).click();
  await expect(page.getByRole("button", { name: "Pause simulation" })).toBeVisible();
  await page.getByRole("button", { name: "Pause simulation" }).click();
  const timeBeforeStep = Number((await page.locator(".particle-time").innerText()).split(" ")[0]);
  await page.getByRole("button", { name: "Advance one simulation step" }).click();
  await expect.poll(async () => Number((await page.locator(".particle-time").innerText()).split(" ")[0])).toBeGreaterThan(timeBeforeStep);
  await page.getByRole("button", { name: "Reset simulation" }).click();
  await expect(page.locator(".particle-time")).toHaveText("0.00 s");

  await page.getByRole("checkbox", { name: "Divider present" }).uncheck();
  await expect(page.getByRole("checkbox", { name: "Divider present" })).not.toBeChecked();
  const sliders = page.locator('.particle-controls input[type="range"]');
  await sliders.nth(1).focus();
  await sliders.nth(1).press("ArrowRight");
  await expect(page.getByText("920 distance units · geometric resize")).toBeVisible();
  await page.getByRole("checkbox", { name: "Show measurements" }).uncheck();
  await expect(page.getByLabel("Live measurements")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Show measurements" }).check();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Experiment saved on this device.")).toBeVisible();
  await page.getByRole("button", { name: "Experiments" }).click();
  await page.locator(".document-recent-open").filter({ hasText: "Diffusion" }).click();
  await expect(page.locator(".particle-studio[data-mode=standalone]")).toBeVisible();
  await expect(page.getByLabel("Live measurements")).toContainText("115 particles");
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector<HTMLElement>(".particle-controls")?.scrollTo(0, 0); document.querySelector<HTMLElement>(".particle-workspace")?.scrollTo(0, 0); });
  await page.screenshot({ path: testInfo.outputPath(testInfo.project.name === "chromium" ? "particle-studio-desktop.png" : "particle-studio-mobile.png") });
  expect(pageErrors).toEqual([]);
});

test("Particle Studio permits selection and inspection of a configured particle", async ({ page }) => {
  await page.goto("/Lycium/tools/particle");
  await page.getByRole("button", { name: /Elastic Collision/ }).click();
  const canvas = page.locator('canvas[aria-label^="Two dimensional hard-particle gas simulation"]');
  const point = await canvas.evaluate(element => {
    const rect = element.getBoundingClientRect(), scale = Math.min((rect.width - 32) / 900, (rect.height - 32) / 560);
    return { x: (rect.width - 900 * scale) / 2 + 410 * scale, y: (rect.height - 560 * scale) / 2 + 280 * scale };
  });
  await canvas.click({ position: point });
  await expect(page.getByLabel("Selected particle")).toContainText("light-a");
  await expect(page.getByLabel("Selected particle")).toContainText("Kinetic energy");
});

test("the Particle Studio lecture cue preserves the live state and deterministically reconstructs seeks", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the nested scientific lecture once on desktop Chromium.");
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Kinetic theory and diffusion/ }).click();
  await expect(page.locator(".slideshow-thumb")).toHaveCount(6);
  await page.evaluate(() => {
    const target = window as typeof window & { __particleStates?: unknown[] };
    target.__particleStates = [];
    window.addEventListener("message", event => {
      if (event.data?.applicationId === "particle-studio" && event.data?.type === "state") target.__particleStates?.push(event.data.state);
    });
  });
  await page.getByRole("button", { name: "Present", exact: true }).click();
  for (let index = 0; index < 4; index++) await page.getByRole("button", { name: "Next slide" }).click();
  const studio = page.frameLocator('iframe[title="Embedded Particle Studio"]');
  await expect(page.locator('iframe[title="Embedded Particle Studio"]')).toBeAttached();
  await expect(studio.locator('canvas[aria-label^="Two dimensional hard-particle gas simulation"]')).toBeVisible({ timeout: 20_000 });
  await expect(studio.getByRole("heading", { name: "Populations" })).toHaveCount(0);
  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __particleStates?: { particles: unknown[]; elapsed: number }[] }).__particleStates?.length ?? 0)).toBeGreaterThan(0);
  const separated = await page.evaluate(() => (window as typeof window & { __particleStates: { particles: unknown[]; elapsed: number }[] }).__particleStates.at(-1)!);
  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __particleStates?: unknown[] }).__particleStates?.length ?? 0)).toBeGreaterThan(1);
  const opened = await page.evaluate(() => (window as typeof window & { __particleStates: { particles: unknown[]; elapsed: number }[] }).__particleStates.at(-1)!);
  expect(opened.particles).toEqual(separated.particles);
  expect(opened.elapsed).toBe(separated.elapsed);
  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __particleStates?: unknown[] }).__particleStates?.length ?? 0)).toBeGreaterThan(2);
  const mixed = await page.evaluate(() => (window as typeof window & { __particleStates: { particles: unknown[]; elapsed: number }[] }).__particleStates.at(-1)!);
  expect(mixed.particles).not.toEqual(opened.particles);
  await page.getByRole("button", { name: "Previous sentence" }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __particleStates?: unknown[] }).__particleStates?.length ?? 0)).toBeGreaterThan(3);
  const rewound = await page.evaluate(() => (window as typeof window & { __particleStates: { particles: unknown[]; elapsed: number }[] }).__particleStates.at(-1)!);
  expect(rewound).toEqual(opened);
  await page.screenshot({ path: testInfo.outputPath("particle-studio-slideshow-embed.png") });
});
