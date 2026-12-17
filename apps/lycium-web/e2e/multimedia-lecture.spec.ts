import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

const courseSlug = "general-chemistry-i-atomic-identity-periodicity-and-reaction-stoichiometry-general-chemistry-artifact-production-sample";

async function openSection(page: import("@playwright/test").Page, label: RegExp) {
  const section = page.getByRole("button", { name: label });
  if (!(await section.isVisible())) {
    await page.getByRole("button", { name: "Course outline", exact: true }).click();
  }
  await section.click();
}

async function openModule(page: import("@playwright/test").Page, label: RegExp) {
  const module = page.getByRole("button", { name: label });
  if (!(await module.isVisible())) await page.getByRole("button", { name: "Course outline", exact: true }).click();
  await module.click();
}

test("artifact-first chemistry instruction and nested Atom Studio activity render responsively", async ({ page }) => {
  await page.goto(`/Lycium/courses/${courseSlug}`);
  await page.getByRole("button", { name: "Start course" }).click();
  await openSection(page, /1\.1 Atomic identity and subatomic particles/);

  const lecture = page.frameLocator('iframe[title="Lecture: Atomic identity and subatomic particles"]');
  const lectureFrame = page.locator('iframe[title="Lecture: Atomic identity and subatomic particles"]');
  await expect(lectureFrame).toHaveAttribute("src", /\/Lycium\/embed\/slideshow\?build=[^&]+&layout=responsive/);
  await lectureFrame.scrollIntoViewIfNeeded();
  await expect(page.locator(".content-view--artifact")).toBeVisible();
  const initialViewportWidth = page.viewportSize()?.width ?? 1280;
  const initialArtifactWidth = await page.locator(".content-view--artifact").evaluate(node => node.getBoundingClientRect().width);
  if (initialViewportWidth >= 760) expect(initialArtifactWidth).toBeGreaterThan(760);
  else expect(initialArtifactWidth).toBeGreaterThan(initialViewportWidth * 0.75);
  await expect(lecture.getByRole("region", { name: "Atomic Identity, Isotopes, and Ions presentation" })).toBeVisible();
  await expect(lecture.getByRole("heading", { name: "Atomic Identity, Isotopes, and Ions" })).toBeVisible();
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await expect(lecture.getByLabel(/Transcript for A count that identifies an element/)).toContainText("number of protons in its nucleus");
  const narration = lecture.getByRole("region", { name: "Narrated lecture playback" });
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(1).click();
  const activeSentence = lecture.locator('.course-slideshow-sentences button[aria-current="step"]');
  await expect(activeSentence).toContainText("The answer is not its mass");
  await expect(lecture.getByRole("button", { name: "Turn captions off" })).toHaveAttribute("aria-pressed", "true");
  await expect(lecture.locator(".course-slideshow-caption")).toContainText("The answer is not its mass");
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(0).click();
  await expect(lecture.locator('.course-slideshow-sentences button[aria-current="step"]')).toContainText("Begin with the question");
  expect(await lecture.locator(".course-slideshow-transcript").evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(16);
  expect(await lecture.getByRole("button", { name: "Next chapter" }).evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
  await lecture.getByLabel("Choose chapter").selectOption({ label: "3. Carbon-12 and carbon-14" });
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
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await expect(page.locator(".content-view--artifact")).toBeVisible();
  const mobileDimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(mobileDimensions.scroll).toBeLessThanOrEqual(mobileDimensions.viewport + 1);
  await expect(lecture.getByLabel(/Transcript for A count that identifies an element/)).toBeVisible();
});

test("CHEM 1210 electronic structure lecture, passive demonstrations, and assessment render in course context", async ({ page }, testInfo) => {
  await page.goto(`/Lycium/courses/${courseSlug}`);
  await page.getByRole("button", { name: "Start course" }).click();
  await openModule(page, /Module 3: Electronic Structure and Periodicity/);
  await openSection(page, /Electronic Structure and Periodicity — 50-minute instructional lecture/);

  const presentationFrame = page.locator('iframe[title="Lecture: Electronic Structure and Periodicity — General Chemistry I"]');
  await expect(presentationFrame).toHaveAttribute("src", /\/Lycium\/embed\/slideshow\?build=[^&]+&layout=responsive/);
  const lecture = page.frameLocator('iframe[title="Lecture: Electronic Structure and Periodicity — General Chemistry I"]');
  await expect(lecture.getByRole("heading", { name: "Electronic Structure and Periodicity — General Chemistry I" })).toBeVisible();
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await expect(lecture.getByLabel(/Transcript for Electronic structure and periodicity/)).toContainText("electron arrangements of atoms");
  const stageBounds = await lecture.locator(".course-slideshow-stage").boundingBox();
  expect(stageBounds).not.toBeNull();
  expect(Math.abs((stageBounds!.width / stageBounds!.height) - (16 / 9))).toBeLessThan(.03);
  await expect(lecture.locator(".course-slideshow-transcript")).toHaveCSS("overflow-y", "auto");
  await lecture.getByLabel("Choose chapter").selectOption({ label: "7. Atom Studio: compare carbon and oxygen" });
  const atom = lecture.frameLocator('iframe[title="Embedded Atom Studio"]');
  await expect(atom.locator(".orbital-diagram")).toBeVisible();
  await expect(atom.getByRole("button", { name: "Electron Configuration" })).toBeVisible();
  await lecture.locator(".course-slideshow-stage").screenshot({ path: resolve(process.cwd(), `../../docs/course-production/fixtures/benchmark-electronic-structure-atom-${testInfo.project.name}.png`) });
  await expect(lecture.locator('iframe[title="Embedded Atom Studio"]')).toHaveAttribute("tabindex", "-1");
  await expect(lecture.locator(".slideshow-passive-presentation .lycium-application-embed-controls")).toHaveCount(0);
  await lecture.getByRole("button", { name: "Hide transcript" }).click();
  const scrollBefore = await page.locator(".course-content-host").evaluate(node => ({ top: node.scrollTop, height: node.scrollHeight, client: node.clientHeight }));
  await lecture.locator("[data-passive-presentation='true'] > rect").first().hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => page.locator(".course-content-host").evaluate(node => node.scrollTop)).toBeGreaterThan(scrollBefore.top);
  const atomTimeOrigin = await atom.locator("body").evaluate(() => performance.timeOrigin);
  await lecture.getByLabel("Choose chapter").selectOption({ label: "16. Configuration connects to the table" });
  await expect(atom.locator(".orbital-diagram")).toBeVisible();
  expect(await atom.locator("body").evaluate(() => performance.timeOrigin)).toBe(atomTimeOrigin);
  const board = lecture.frameLocator('iframe[title="Embedded Blackboard"]');
  await expect(board.getByRole("img", { name: "Phosphorus electron filling: 3p" })).toBeVisible();
  const boardTimeOrigin = await board.locator("body").evaluate(() => performance.timeOrigin);
  await lecture.getByLabel("Choose chapter").selectOption({ label: "17. Worked example: phosphorus" });
  await expect(board.getByRole("img", { name: "Phosphorus electron filling: 3p" })).toBeVisible();
  expect(await board.locator("body").evaluate(() => performance.timeOrigin)).toBe(boardTimeOrigin);
  await expect(board.locator("g.blackboard-transition-stroke")).toHaveCount(3);
  await expect(board.locator("g.blackboard-transition-stroke").first()).toBeVisible();
  await lecture.locator(".course-slideshow-stage").screenshot({ path: resolve(process.cwd(), `../../docs/course-production/fixtures/benchmark-electronic-structure-blackboard-${testInfo.project.name}.png`) });
  await lecture.getByLabel("Choose chapter").selectOption({ label: "21. Explore group patterns in the Periodic Table" });
  await expect(lecture.frameLocator('iframe[title="Embedded Periodic Table"]').getByRole("grid", { name: /Periodic table/ })).toBeVisible();
  await lecture.getByRole("button", { name: "Show transcript" }).click();

  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const layout = lecture.locator(".course-slideshow-learning-layout");
    const geometry = await layout.evaluate(node => {
      const stage = node.querySelector(".course-slideshow-stage")!.getBoundingClientRect();
      const transcript = node.querySelector(".course-slideshow-transcript")!.getBoundingClientRect();
      return { width: node.getBoundingClientRect().width, innerWidth: window.innerWidth, ratio: stage.width / stage.height, stageLeft: stage.left, stageRight: stage.right, transcriptLeft: transcript.left, transcriptRight: transcript.right, transcriptBottom: transcript.bottom, stageBottom: stage.bottom, transcriptTop: transcript.top };
    });
    expect(Math.abs(geometry.ratio - 16 / 9)).toBeLessThan(.03);
    expect(geometry.stageRight).toBeLessThanOrEqual(geometry.innerWidth + 1);
    expect(geometry.transcriptLeft).toBeGreaterThanOrEqual(geometry.stageLeft - 1);
    expect(geometry.transcriptRight).toBeLessThanOrEqual(geometry.stageRight + 1);
    expect(geometry.transcriptBottom).toBeLessThanOrEqual(geometry.stageBottom + 1);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  await openSection(page, /3\.5 Knowledge Check — Electronic Structure/);
  const assessment = page.frameLocator('iframe[title="Knowledge Check — Electronic Structure"]');
  await expect(assessment.getByText("Graded self-study")).toBeVisible();
  await expect(assessment.getByText("not independently verified academic results")).toBeVisible();
  await openSection(page, /3\.3 Practical — Construct Chlorine-37/);
  const practical = page.frameLocator('iframe[title="Practical — Construct Chlorine-37"]');
  await expect(practical.getByText("Ungraded assignment")).toBeVisible();
  const practicalAtom = practical.frameLocator('iframe[title="Atom Studio practical assessment"]');
  await expect(practicalAtom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test("lecture narration reads the slide script, resumes, and advances automatically", async ({ page }) => {
  await page.addInitScript(() => {
    type MockUtterance = { text: string; rate: number; volume: number; onend: (() => void) | null; onboundary: ((event: { charIndex: number }) => void) | null };
    const spoken: MockUtterance[] = [];
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (options?.name === "lycium-kokoro-narration") {
          this.postMessage = (message: { id?: string }) => {
            if (message.id) queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", {
              data: { type: "error", id: message.id, fatal: true, message: "Test device voice fallback" },
            })));
          };
        }
      }
    };
    class MockSpeechUtterance {
      rate = 1;
      volume = 1;
      lang = "en-US";
      onend: (() => void) | null = null;
      onboundary: ((event: { charIndex: number }) => void) | null = null;
      constructor(readonly text: string) {}
    }
    let paused = false;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: MockSpeechUtterance });
    Object.defineProperty(window, "speechSynthesis", { value: {
      get paused() { return paused; },
      cancel: () => { paused = false; },
      speak: (utterance: MockUtterance) => { spoken.push(utterance); },
      pause: () => { paused = true; },
      resume: () => { paused = false; },
    } });
    Object.defineProperty(window, "__lectureSpeech", { value: {
      spoken,
      finish: () => spoken.at(-1)?.onend?.(),
      boundary: (charIndex: number) => spoken.at(-1)?.onboundary?.({ charIndex }),
    } });
  });

  await page.goto(`/Lycium/courses/${courseSlug}`);
  await page.getByRole("button", { name: "Start course" }).click();
  await openModule(page, /Module 3: Electronic Structure and Periodicity/);
  await openSection(page, /Electronic Structure and Periodicity — 50-minute instructional lecture/);
  const lecture = page.frameLocator('iframe[title="Lecture: Electronic Structure and Periodicity — General Chemistry I"]');
  const lectureFrame = page.locator('iframe[title="Lecture: Electronic Structure and Periodicity — General Chemistry I"]');
  await expect(lectureFrame).toHaveAttribute("src", /build=/);
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await lecture.locator(".lecture-narration-volume").hover();
  await expect(lecture.getByRole("slider", { name: "Playback volume" })).toBeVisible();
  await lecture.getByLabel("Playback speed").selectOption("1.25");
  const volume = lecture.getByLabel("Playback volume");
  await volume.evaluate((node: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(node, "0.5");
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(volume).toHaveValue("0.5");
  await lecture.getByRole("button", { name: "Play lecture" }).click();
  await lecture.getByRole("button", { name: "Use device voice" }).click();
  const first = await lecture.locator("body").evaluate(node => (node.ownerDocument.defaultView as Window & { __lectureSpeech: { spoken: Array<{ text: string; rate: number; volume: number }> } }).__lectureSpeech.spoken[0]);
  expect(first.text).toContain("Welcome. Today we will connect the electron arrangements");
  expect(first).toMatchObject({ rate: 1.25, volume: 0.5 });

  await lecture.locator("body").evaluate(node => (node.ownerDocument.defaultView as Window & { __lectureSpeech: { boundary: (index: number) => void; finish: () => void } }).__lectureSpeech.boundary(180));
  await expect(lecture.locator(".course-slideshow-sentences button[aria-current=step]")).toBeVisible();
  await lecture.locator("body").evaluate(node => (node.ownerDocument.defaultView as Window & { __lectureSpeech: { finish: () => void } }).__lectureSpeech.finish());
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("1");
  await expect(lecture.getByLabel(/Transcript for Today’s map: arrangement to properties/)).toContainText("subshell receiving the differentiating electron");
  await expect(lecture.getByRole("button", { name: "Pause lecture" })).toBeVisible();
  await lecture.getByRole("button", { name: "Pause lecture" }).click();
  await expect(lecture.getByRole("button", { name: "Play lecture" })).toBeVisible();
});
