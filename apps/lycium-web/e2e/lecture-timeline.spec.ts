import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

function lectureFixture() {
  const carbon = { version: 1, protons: 6, neutrons: 6, electrons: 6, orbitalSource: "generated", orbitals: [{ subshell: "1s", orbitals: [["up", "down"]] }, { subshell: "2s", orbitals: [["up", "down"]] }, { subshell: "2p", orbitals: [["up"], ["up"], ["up"]] }] };
  const emptyBoard = { version: 1, id: "lesson-board", title: "Lesson board", objects: [], assets: [], settings: { background: "dots", snapToGrid: false, shapeRecognition: true, gridSize: 24 } };
  const completedBoard = { ...emptyBoard, objects: [{ id: "lesson-stroke", type: "stroke", x: 80, y: 80, width: 120, height: 60, rotation: 0, layer: 0, locked: false, style: { stroke: "#1d4ed8", fill: "transparent", strokeWidth: 3, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 600, fontFamily: "sans-serif", textAlign: "left" }, points: [{ x: 0, y: 60 }, { x: 60, y: 0 }, { x: 120, y: 60 }] }] };
  const application = (slide: number) => ({ id: `application-${slide}`, type: "slide-application", applicationId: "atom-studio", config: { atomDocument: { version: 1, protons: 0, neutrons: 0, electrons: 0, orbitals: [], orbitalSource: "generated" } }, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, x: 70, y: 80, width: 520, height: 520, rotation: 0, layer: 0, locked: true, style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" }, instanceId: `instance-${slide}`, lineageId: "stable-atom-lineage" });
  const boardApplication = (slide: number) => ({ id: `board-application-${slide}`, type: "slide-application", applicationId: "blackboard", config: { blackboardDocument: emptyBoard }, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, x: 650, y: 80, width: 520, height: 520, rotation: 0, layer: 1, locked: true, style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" }, instanceId: `board-instance-${slide}`, lineageId: "stable-board-lineage" });
  const slides = Array.from({ length: 5 }, (_, index) => {
    const sentences = [{ id: `sentence-${index + 1}-a`, text: `Chapter ${index + 1}, first sentence. ` }, { id: `sentence-${index + 1}-b`, text: `Chapter ${index + 1}, second sentence.` }];
    return { id: `slide-${index + 1}`, title: `Chapter ${index + 1}`, layout: "blank", background: "#ffffff", notes: sentences.map(sentence => sentence.text).join(""), lecture: { sentences, cues: [{ sentenceId: sentences[1]!.id, targetLineageId: "stable-atom-lineage", state: { atomDocument: carbon } }, { sentenceId: sentences[1]!.id, targetLineageId: "stable-board-lineage", state: { blackboardDocument: completedBoard } }] }, learningObjectives: [], objects: [application(index + 1), boardApplication(index + 1)] };
  });
  return { version: 1, id: "lecture-timeline-fixture", title: "Five chapter lecture", theme: "scientific-blue", slides, assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] } };
}

async function mountLecture(page: import("@playwright/test").Page, presentationDocument = lectureFixture(), permissions = { allowInteraction: false, allowAssistance: false }, theme: "light" | "dark" = "light") {
  // Keep narration pending while timeline interaction is tested, without downloading a model.
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (options?.name === "lycium-kokoro-narration") {
          this.terminate();
          this.postMessage = () => {};
        }
      }
    };
  });
  await page.request.get("/Lycium/embed/slideshow?layout=responsive");
  await page.goto("/Lycium/");
  await page.evaluate(({ presentationDocument, permissions, theme }) => {
    const frame = window.document.createElement("iframe");
    let initializedDocument: Document | null = null;
    frame.title = "Five chapter lecture fixture";
    frame.style.width = "100%";
    frame.style.height = "1100px";
    frame.style.border = "0";
    frame.allowFullscreen = true;
    const initialize = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== location.origin || event.data?.type !== "ready" || !frame.contentDocument || frame.contentDocument === initializedDocument) return;
      initializedDocument = frame.contentDocument;
      frame.contentWindow?.postMessage({ protocol: 1, type: "initialize", applicationId: "slideshow", config: { presentationDocument }, permissions, theme }, location.origin);
    };
    window.addEventListener("message", initialize);
    frame.src = `${location.origin}/Lycium/embed/slideshow?layout=responsive`;
    window.document.body.append(frame);
    (window as Window & { __lectureFrame?: HTMLIFrameElement }).__lectureFrame = frame;
  }, { presentationDocument, permissions, theme });
  const lecture = page.frameLocator('iframe[title="Five chapter lecture fixture"]');
  const title = (presentationDocument as { title: string }).title;
  await expect(lecture.getByRole("heading", { name: title })).toBeVisible({ timeout: 20_000 });
  return lecture;
}

test("five chapter timeline seeks by pointer and keyboard without replacing a stable tool lineage", async ({ page }) => {
  const lecture = await mountLecture(page);
  const slider = lecture.getByRole("slider", { name: "Lecture position" });
  const atom = lecture.frameLocator('iframe[title="Embedded Atom Studio"]');
  const board = lecture.frameLocator('iframe[title="Embedded Blackboard"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  const timeOrigin = await atom.locator("body").evaluate(node => node.ownerDocument.defaultView!.performance.timeOrigin);
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(1).evaluate(node => (node as HTMLButtonElement).click());
  await expect(atom.getByText("Carbon", { exact: true })).toBeVisible();
  await expect(board.locator(".blackboard-embed-reader svg > g > path")).toHaveCount(1);
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(0).evaluate(node => (node as HTMLButtonElement).click());
  await expect(atom.getByText("Unknown element", { exact: true })).toBeVisible();
  await expect(board.locator(".blackboard-embed-reader svg > g > path")).toHaveCount(0);
  expect(await atom.locator("body").evaluate(node => node.ownerDocument.defaultView!.performance.timeOrigin)).toBe(timeOrigin);
  const bounds = await slider.evaluate(node => { const rect = node.getBoundingClientRect(); return { left: rect.left, width: rect.width, top: rect.top, height: rect.height }; });
  await slider.dispatchEvent("pointerup", { clientX: bounds.left + bounds.width * .5, clientY: bounds.top + bounds.height / 2, pointerType: "mouse" });
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("2");
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await lecture.locator(".course-slideshow").press("k");
  await expect(lecture.getByRole("button", { name: /Pause lecture|Buffering narration/ })).toBeVisible();
  const stage = lecture.locator(".course-slideshow-stage");
  await stage.dispatchEvent("click");
  await expect(lecture.getByRole("button", { name: "Play lecture" })).toBeVisible();
  const feedback = stage.locator(".course-playback-feedback");
  await expect(feedback).toBeVisible();
  const centerOffset = await feedback.evaluate(node => {
    const feedbackRect = node.getBoundingClientRect();
    const stageRect = node.parentElement!.getBoundingClientRect();
    return { x: Math.abs(feedbackRect.x + feedbackRect.width / 2 - stageRect.x - stageRect.width / 2), y: Math.abs(feedbackRect.y + feedbackRect.height / 2 - stageRect.y - stageRect.height / 2) };
  });
  expect(centerOffset.x).toBeLessThan(3);
  expect(centerOffset.y).toBeLessThan(3);
  await lecture.locator(".course-slideshow").press("Space");
  await expect(lecture.getByRole("button", { name: /Pause lecture|Buffering narration/ })).toBeVisible();
  await lecture.locator(".course-slideshow").press("Space");
  await expect(lecture.getByRole("button", { name: "Play lecture" })).toBeVisible();
  expect(await atom.locator("body").evaluate(node => node.ownerDocument.defaultView!.performance.timeOrigin)).toBe(timeOrigin);
  await slider.focus();
  await page.keyboard.press("End");
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("4");
  expect(await atom.locator("body").evaluate(node => node.ownerDocument.defaultView!.performance.timeOrigin)).toBe(timeOrigin);
  await expect(slider).toHaveAttribute("aria-valuetext", /Chapter 5, sentence 1/);
});

test("touch pointer seek can select a later chapter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const lecture = await mountLecture(page);
  const slider = lecture.getByRole("slider", { name: "Lecture position" });
  const bounds = await slider.evaluate(node => { const rect = node.getBoundingClientRect(); return { left: rect.left, width: rect.width, top: rect.top, height: rect.height }; });
  await slider.dispatchEvent("pointerup", { clientX: bounds.left + bounds.width * .85, clientY: bounds.top + bounds.height / 2, pointerType: "touch" });
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("4");
});

test("learner presentation renders in light and dark themes with reduced motion on desktop and mobile", async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  for (const theme of ["light", "dark"] as const) {
    const lecture = await mountLecture(page, lectureFixture(), { allowInteraction: false, allowAssistance: false }, theme);
    const stage = lecture.locator(".course-slideshow");
    await lecture.getByRole("button", { name: "Show transcript" }).click();
    await expect(stage).toBeVisible();
    const atom = lecture.frameLocator('iframe[title="Embedded Atom Studio"]');
    const board = lecture.frameLocator('iframe[title="Embedded Blackboard"]');
    await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
    await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(1).evaluate(node => (node as HTMLButtonElement).click());
    await expect(atom.getByText("Carbon", { exact: true })).toBeVisible();
    await expect(board.locator(".blackboard-embed-reader svg > g > path")).toHaveCount(1);
    await expect.poll(() => lecture.locator("html").getAttribute("data-theme")).toBe(theme);
    expect(await lecture.locator("html").evaluate(node => getComputedStyle(node).colorScheme)).toBe(theme);
    expect(await lecture.locator("body").evaluate(node => node.ownerDocument.defaultView!.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    const screenshot = resolve(process.cwd(), `../../docs/course-production/fixtures/lecture-player-${theme}-reduced-${testInfo.project.name}.png`);
    await lecture.locator(".course-slideshow").screenshot({ path: screenshot });
    await page.locator('iframe[title="Five chapter lecture fixture"]').evaluate(frame => frame.remove());
  }
});

test("learner presentation enters and exits fullscreen on desktop", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Fullscreen browser support is verified in the desktop Chromium project.");
  const lecture = await mountLecture(page, lectureFixture(), { allowInteraction: false, allowAssistance: false }, "dark");
  const stage = lecture.locator(".course-slideshow");
  await lecture.getByRole("button", { name: "Next sentence", exact: true }).click();
  await expect(lecture.locator(".course-slideshow-caption")).toContainText("second sentence");
  await lecture.getByRole("button", { name: "Previous sentence", exact: true }).click();
  await expect(lecture.locator(".course-slideshow-caption")).toContainText("first sentence");
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(1).evaluate(node => (node as HTMLButtonElement).click());
  await expect(lecture.frameLocator('iframe[title="Embedded Atom Studio"]').getByText("Carbon", { exact: true })).toBeVisible();
  await lecture.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect(lecture.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  await expect.poll(() => stage.evaluate(node => node.ownerDocument.fullscreenElement === node)).toBe(true);
  const canvas = await lecture.locator(".course-slideshow-stage").boundingBox();
  expect(canvas).not.toBeNull();
  const fullscreen = await stage.boundingBox();
  expect(Math.abs(canvas!.width - fullscreen!.width)).toBeLessThan(2);
  const toolbar = await lecture.locator(".course-lecture-toolbar").boundingBox();
  expect(Math.abs(toolbar!.width - canvas!.width)).toBeLessThan(2);
  await expect(lecture.locator(".course-slideshow-stage > svg")).toHaveAttribute("preserveAspectRatio", "xMidYMid meet");
  await stage.screenshot({ path: resolve(process.cwd(), `../../docs/course-production/fixtures/lecture-player-fullscreen-dark-${testInfo.project.name}.png`) });
  await lecture.locator("body").press("Escape");
  await expect(lecture.getByRole("button", { name: "Enter fullscreen" })).toBeVisible();
  await expect.poll(() => stage.evaluate(node => node.ownerDocument.fullscreenElement === null)).toBe(true);
});

test("transcript overlays the full-width slide viewport without resizing or covering controls", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "The presentation overlay geometry is checked in desktop Chromium.");
  await page.setViewportSize({ width: 1600, height: 1100 });
  const lecture = await mountLecture(page);
  const stage = lecture.locator(".course-slideshow-stage");
  const transcript = lecture.getByLabel(/Transcript for Chapter 1/);
  await expect(transcript).toHaveCount(0);
  await expect(lecture.getByRole("button", { name: "Turn captions off" })).toHaveAttribute("aria-pressed", "true");
  const before = await stage.boundingBox();
  expect(before).not.toBeNull();
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await expect(transcript).toBeVisible();
  const stageWithTranscript = await stage.boundingBox();
  expect(stageWithTranscript?.width).toBe(before!.width);
  const stageRect = await stage.boundingBox();
  const transcriptRect = await transcript.boundingBox();
  expect(stageRect).not.toBeNull();
  expect(transcriptRect).not.toBeNull();
  expect(transcriptRect!.x).toBeGreaterThanOrEqual(stageRect!.x);
  expect(transcriptRect!.y).toBeGreaterThanOrEqual(stageRect!.y);
  expect(transcriptRect!.x + transcriptRect!.width).toBeLessThanOrEqual(stageRect!.x + stageRect!.width);
  expect(transcriptRect!.y + transcriptRect!.height).toBeLessThanOrEqual(stageRect!.y + stageRect!.height);
  await lecture.getByRole("button", { name: "Hide transcript" }).click();
  await expect(transcript).toHaveCount(0);
  expect((await stage.boundingBox())?.width).toBe(before!.width);
  const nav = lecture.getByRole("navigation", { name: "Lecture transport" });
  await expect(nav.getByRole("button", { name: "Restart presentation" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: "Follow script" })).toHaveCount(0);
  await expect(nav.getByText(/sentences/)).toHaveCount(0);
  const captions = nav.getByRole("button", { name: "Turn captions off" });
  await expect(captions).toBeVisible();
  await captions.click();
  await expect(nav.getByRole("button", { name: "Turn captions on" })).toHaveAttribute("aria-pressed", "false");
  await nav.getByRole("button", { name: "Turn captions on" }).click();
  await expect(nav.getByRole("button", { name: "Turn captions off" })).toHaveAttribute("aria-pressed", "true");
  const primary = lecture.locator(".course-lecture-control-group-primary");
  const secondary = lecture.locator(".course-lecture-control-group-secondary");
  const primaryBounds = await primary.boundingBox();
  const secondaryBounds = await secondary.boundingBox();
  const stageBounds = await stage.boundingBox();
  const timelineBounds = await lecture.locator(".course-lecture-timeline").boundingBox();
  expect(primaryBounds).not.toBeNull();
  expect(secondaryBounds).not.toBeNull();
  expect(stageBounds).not.toBeNull();
  expect(timelineBounds).not.toBeNull();
  expect(primaryBounds!.x + primaryBounds!.width).toBeLessThanOrEqual(secondaryBounds!.x + 1);
  expect(timelineBounds!.x).toBeCloseTo(stageBounds!.x, 0);
  expect(timelineBounds!.width).toBeCloseTo(stageBounds!.width, 0);
  const previous = await primary.getByRole("button", { name: "Previous chapter" }).boundingBox();
  const play = await primary.getByRole("button", { name: "Play lecture" }).boundingBox();
  const next = await primary.getByRole("button", { name: "Next chapter" }).boundingBox();
  expect(previous && play && next).toBeTruthy();
  expect(previous!.x).toBeLessThan(play!.x);
  expect(play!.x).toBeLessThan(next!.x);
  await expect(secondary.getByRole("combobox", { name: "Playback speed" })).toBeVisible();
  await expect(secondary.getByRole("button", { name: /captions/ })).toBeVisible();
  await expect(lecture.getByText(/Device voice · fallback/)).toHaveCount(0);
  const toolbar = lecture.locator(".course-lecture-toolbar");
  await expect(lecture.getByRole("button", { name: "Enter fullscreen" })).toBeVisible();
  await lecture.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect.poll(() => lecture.locator(".course-slideshow").evaluate(node => node.ownerDocument.fullscreenElement === node)).toBe(true);
  await lecture.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect.poll(() => lecture.locator(".course-slideshow").evaluate(node => node.ownerDocument.fullscreenElement === node)).toBe(false);
  for (const viewport of [{ width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const [bar, left, right] = await Promise.all([toolbar.boundingBox(), primary.boundingBox(), secondary.boundingBox()]);
    expect(bar && left && right).not.toBeNull();
    expect(left!.x).toBeGreaterThanOrEqual(bar!.x);
    expect(left!.x + left!.width).toBeLessThanOrEqual(bar!.x + bar!.width + 1);
    expect(right!.x).toBeGreaterThanOrEqual(bar!.x);
    expect(right!.x + right!.width).toBeLessThanOrEqual(bar!.x + bar!.width + 1);
    if (viewport.width <= 560) expect(left!.y + left!.height).toBeLessThanOrEqual(right!.y + 1);
    else expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x + 1);
  }
});

test("a clipped Slideshow video routes local timeline seeks to the existing player", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    let time = 0;
    let paused = true;
    Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => paused });
    HTMLMediaElement.prototype.play = function() { paused = false; return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function() { paused = true; };
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => time, set: value => { time = Number(value); } });
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => 1 });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 1000 });
  });
  const presentation = { version: 1, id: "video-lecture", title: "Clipped media", theme: "scientific-blue", assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] }, slides: [{ id: "video-slide", title: "Assigned clip", layout: "blank", background: "#ffffff", notes: "", learningObjectives: [], objects: [{ id: "video-object", type: "slide-video", videoReference: { url: "https://media.example/lesson.mp4", title: "Assigned clip", mode: "excerpt", startSeconds: 750, endSeconds: 855 }, x: 0, y: 0, width: 1280, height: 720, rotation: 0, layer: 0, locked: true, style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" }, instanceId: "video-instance", lineageId: "video-lineage" }] }] };
  const lecture = await mountLecture(page, presentation);
  const playerStage = await lecture.locator(".course-slideshow-stage").boundingBox();
  const playerTimeline = await lecture.locator(".course-lecture-timeline").boundingBox();
  expect(playerStage && playerTimeline).not.toBeNull();
  expect(playerTimeline!.x).toBeCloseTo(playerStage!.x, 0);
  expect(playerTimeline!.width).toBeCloseTo(playerStage!.width, 0);
  const video = lecture.frameLocator('iframe[title="Assigned clip"]').getByRole("main", { name: "Assigned clip" }).getByLabel("Assigned clip");
  await expect(video).toBeVisible();
  await video.evaluate(node => node.dispatchEvent(new Event("loadedmetadata")));
  await expect(video).toHaveJSProperty("controls", false);
  await lecture.getByRole("button", { name: "Play lecture" }).click();
  await expect(video).toHaveJSProperty("paused", false);
  await lecture.getByRole("button", { name: /Pause lecture|Buffering narration/ }).click();
  await expect(video).toHaveJSProperty("paused", true);
  await lecture.getByRole("combobox", { name: "Playback speed" }).selectOption("1.25");
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).playbackRate)).toBe(1.25);
  const volume = lecture.getByRole("slider", { name: "Playback volume" });
  await volume.focus();
  await volume.press("Home");
  for (let step = 0; step < 9; step += 1) await volume.press("ArrowRight");
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).volume)).toBeCloseTo(0.45, 2);
  const slider = lecture.getByRole("slider", { name: "Lecture position" });
  const bounds = await slider.evaluate(node => { const rect = node.getBoundingClientRect(); return { left: rect.left, width: rect.width, top: rect.top, height: rect.height }; });
  await slider.dispatchEvent("pointerup", { clientX: bounds.left + bounds.width * .5, clientY: bounds.top + bounds.height / 2, pointerType: "mouse" });
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeCloseTo(802.5, 1);
  await video.evaluate(node => node.dispatchEvent(new Event("timeupdate")));
  await expect.poll(() => lecture.locator("body").evaluate(() => Object.entries(localStorage).find(([key]) => key.startsWith("lycium-lecture-video:v1:video-lecture:local:video-slide:"))?.[1])).toBe("802.5");

  await page.locator('iframe[title="Five chapter lecture fixture"]').evaluate(frame => frame.contentWindow?.location.reload());
  const reloaded = page.frameLocator('iframe[title="Five chapter lecture fixture"]');
  await expect(reloaded.getByRole("heading", { name: "Clipped media" })).toBeVisible();
  await expect(reloaded.getByRole("slider", { name: "Lecture position" })).toHaveAttribute("aria-valuetext", /802 seconds/);
  const resumedVideo = reloaded.frameLocator('iframe[title="Assigned clip"]').getByRole("main", { name: "Assigned clip" }).getByLabel("Assigned clip");
  await expect(resumedVideo).toBeVisible();
  await expect(reloaded.frameLocator('iframe[title="Assigned clip"]').locator(".video-shell")).toHaveAttribute("data-host-seek-target", "802.5");
  await resumedVideo.evaluate(node => node.dispatchEvent(new Event("loadedmetadata")));
  await page.waitForFunction(() => {
    const presentation = document.querySelector<HTMLIFrameElement>('iframe[title="Five chapter lecture fixture"]');
    const videoFrame = presentation?.contentDocument?.querySelector<HTMLIFrameElement>('iframe[title="Assigned clip"]');
    const video = videoFrame?.contentDocument?.querySelector<HTMLVideoElement>("video");
    return video !== null && video !== undefined && Math.abs(video.currentTime - 802.5) < 0.1;
  });
});

test("a single video can share a lecture scene with read-only Molecule Studio", async ({ page }) => {
  await page.addInitScript(() => {
    let time = 0;
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => time, set: value => { time = Number(value); } });
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => 1 });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 90 });
  });
  const style = { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" };
  const presentation = { version: 1, id: "video-molecule-lesson", title: "Video and molecule lesson", theme: "scientific-blue", assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] }, slides: [{
    id: "video-molecule-slide", title: "A molecule beside its source video", layout: "blank", background: "#ffffff", notes: "Watch the explanation and inspect the molecular structure.", lecture: { sentences: [{ id: "video-molecule-script", text: "Watch the explanation and inspect the molecular structure." }], cues: [] }, learningObjectives: [], objects: [
      { id: "lesson-video", type: "slide-video", videoReference: { url: "https://media.example/lesson.mp4", title: "Source video", mode: "full" }, x: 0, y: 0, width: 620, height: 520, rotation: 0, layer: 0, locked: true, style, instanceId: "lesson-video-instance", lineageId: "lesson-video-lineage" },
      { id: "lesson-molecule", type: "slide-application", applicationId: "molecule-studio", config: { moleculeDocument: { version: 1, atoms: [{ id: "o", element: "O", formalCharge: 0, lonePairs: 2, x: 0, y: 0 }, { id: "h1", element: "H", formalCharge: 0, lonePairs: 0, x: -80, y: 45 }, { id: "h2", element: "H", formalCharge: 0, lonePairs: 0, x: 80, y: 45 }], bonds: [{ id: "b1", source: "o", target: "h1", order: 1 }, { id: "b2", source: "o", target: "h2", order: 1 }] } }, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, x: 640, y: 0, width: 620, height: 520, rotation: 0, layer: 1, locked: true, style, instanceId: "lesson-molecule-instance", lineageId: "lesson-molecule-lineage" },
    ],
  }] };
  const lecture = await mountLecture(page, presentation);
  const videoFrame = lecture.frameLocator('iframe[title="Source video"]');
  await expect(videoFrame.getByRole("main", { name: "Source video" })).toBeVisible();
  await expect(videoFrame.getByRole("main", { name: "Source video" }).getByLabel("Source video")).toBeVisible();
  const moleculeFrame = lecture.frameLocator('iframe[title="Embedded Molecule Studio"]');
  await expect(moleculeFrame.getByRole("application", { name: "Molecule construction canvas" })).toBeVisible();
  await expect(moleculeFrame.locator(".molecule-atom")).toHaveCount(3);

  const videoBounds = await lecture.locator('iframe[title="Source video"]').boundingBox();
  const moleculeBounds = await lecture.locator('iframe[title="Embedded Molecule Studio"]').boundingBox();
  expect(videoBounds).not.toBeNull();
  expect(moleculeBounds).not.toBeNull();
  expect(videoBounds!.x + videoBounds!.width).toBeLessThan(moleculeBounds!.x);
});

test("video completion advances through a native scene and stale media events cannot advance a later activation", async ({ page }) => {
  await page.addInitScript(() => {
    let time = 0;
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => time, set: value => { time = Number(value); } });
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => 1 });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 120 });
  });
  const objectStyle = { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" };
  const videoObject = (id: string, title: string) => ({ id, type: "slide-video", videoReference: { url: "https://media.example/lesson.mp4", title, mode: "full" }, x: 0, y: 0, width: 1280, height: 720, rotation: 0, layer: 0, locked: true, style: objectStyle, instanceId: `${id}-instance`, lineageId: `${id}-lineage` });
  const app = { id: "atom-middle", type: "slide-application", applicationId: "atom-studio", config: {}, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, x: 60, y: 60, width: 520, height: 520, rotation: 0, layer: 0, locked: true, style: objectStyle, instanceId: "atom-middle-instance", lineageId: "atom-middle-lineage" };
  const presentation = { version: 1, id: "mixed-media", title: "Mixed media lesson", theme: "scientific-blue", assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] }, slides: [
    { id: "video-a", title: "Opening clip", layout: "blank", background: "#ffffff", notes: "", learningObjectives: [], objects: [videoObject("video-a-object", "Opening clip")] },
    { id: "native-scene", title: "Native scene", layout: "blank", background: "#ffffff", notes: "Explain the key relationship.", lecture: { sentences: [{ id: "native-sentence", text: "Explain the key relationship." }], cues: [] }, learningObjectives: [], objects: [app] },
    { id: "video-b", title: "Closing clip", layout: "blank", background: "#ffffff", notes: "", learningObjectives: [], objects: [videoObject("video-b-object", "Closing clip")] },
  ] };
  const lecture = await mountLecture(page, presentation);
  const firstPlayer = lecture.frameLocator('iframe[title="Opening clip"]');
  const firstVideo = firstPlayer.getByRole("main", { name: "Opening clip" }).getByLabel("Opening clip");
  await expect(firstVideo).toBeVisible();
  await firstVideo.evaluate(node => { node.dispatchEvent(new Event("loadedmetadata")); node.currentTime = 120; node.dispatchEvent(new Event("ended")); });
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("1");
  const atom = lecture.frameLocator('iframe[title="Embedded Atom Studio"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await expect(lecture.getByRole("button", { name: "Play lecture" })).toBeVisible();
  await page.evaluate(() => {
    const slideshow = (window as Window & { __lectureFrame?: HTMLIFrameElement }).__lectureFrame;
    const nested = slideshow?.contentDocument?.querySelector<HTMLIFrameElement>('iframe[title="Opening clip"]');
    (window as Window & { __staleVideoWindow?: Window | null }).__staleVideoWindow = nested?.contentWindow;
  });
  await lecture.getByLabel("Choose chapter").selectOption("2");
  const lastPlayer = lecture.frameLocator('iframe[title="Closing clip"]');
  await expect(lastPlayer.getByRole("main", { name: "Closing clip" })).toBeVisible();

  await page.evaluate(() => (window as Window & { __staleVideoWindow?: Window | null }).__staleVideoWindow?.postMessage({ protocol: 1, type: "completed", applicationId: "video-player" }, location.origin));
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("2");
  await lecture.getByRole("button", { name: "Previous chapter" }).evaluate(node => (node as HTMLButtonElement).click());
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("1");
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await lecture.getByRole("button", { name: "Previous chapter" }).evaluate(node => (node as HTMLButtonElement).click());
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("0");
  await expect(firstPlayer.getByRole("main", { name: "Opening clip" })).toBeVisible();
});

test("lecture playback remains passive when the embedding parent allows application interaction", async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: Array<{ onend: (() => void) | null }> = [];
    class MockUtterance { rate = 1; volume = 1; lang = "en-US"; onend: (() => void) | null = null; onboundary: (() => void) | null = null; constructor(readonly text: string) {} }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: MockUtterance });
    Object.defineProperty(window, "speechSynthesis", { value: { cancel: () => {}, speak: (utterance: { onend: (() => void) | null }) => spoken.push(utterance), pause: () => {}, resume: () => {} } });
    Object.defineProperty(window, "__lectureSpeech", { value: spoken });
  });
  const presentation = lectureFixture();
  for (const slide of presentation.slides) {
    slide.lecture!.cues = [];
    slide.objects[0] = { ...slide.objects[0]!, interactionMode: "interactive", permissions: { allowInteraction: true, allowAssistance: true } };
  }
  const lecture = await mountLecture(page, presentation, { allowInteraction: true, allowAssistance: true });
  const atom = lecture.frameLocator('iframe[title="Embedded Atom Studio"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await expect(lecture.getByRole("button", { name: /Explore|Resume lecture/ })).toHaveCount(0);
  await lecture.getByRole("button", { name: "Play lecture" }).evaluate(node => (node as HTMLButtonElement).click());
  await expect(lecture.getByRole("button", { name: /Pause lecture|Buffering narration/ })).toBeVisible();
  await expect(atom.getByRole("button", { name: "Add proton" })).toBeDisabled();
  await atom.getByRole("button", { name: "Add proton" }).evaluate(node => (node as HTMLButtonElement).click());
  await expect(atom.getByRole("complementary").getByText("Unknown element", { exact: true })).toBeVisible();

  const denied = await mountLecture(page, presentation, { allowInteraction: false, allowAssistance: false });
  await expect(denied.getByRole("button", { name: /Explore|Resume lecture/ })).toHaveCount(0);
  await expect(denied.frameLocator('iframe[title="Embedded Atom Studio"]').getByRole("button", { name: "Add proton" })).toBeDisabled();
});

test("a read-only Reaction Studio play cue runs the existing playback and settles when sentence-seeked", async ({ page }) => {
  const presentation = lectureFixture();
  const slide = presentation.slides[2]!;
  const reactionDocument = { version: 1, reactants: [{ id: "h2", formula: "H2", coefficient: 2, charge: 0, phase: "gas" }, { id: "o2", formula: "O2", coefficient: 1, charge: 0, phase: "gas" }], products: [{ id: "h2o", formula: "H2O", coefficient: 2, charge: 0, phase: "liquid" }], particleQuantities: { h2: 5, o2: 2 }, quantityInputs: [] };
  const reaction = { ...slide.objects[0]!, id: "reaction-app", type: "slide-application", applicationId: "reaction-studio", config: { reactionDocument }, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, lineageId: "reaction-lineage" } as unknown as typeof slide.objects[number];
  slide.objects = [reaction];
  slide.notes = "Start with the balanced equation. The reaction conserves each kind of atom.";
  slide.lecture = { sentences: [{ id: "reaction-setup", text: "Start with the balanced equation. " }, { id: "reaction-start", text: "The reaction conserves each kind of atom." }], cues: [{ sentenceId: "reaction-start", targetLineageId: "reaction-lineage", operation: { type: "play-reaction" } }] };
  const lecture = await mountLecture(page, presentation);
  await lecture.getByLabel("Choose chapter").selectOption("2");
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("2");
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(1).evaluate(node => (node as HTMLButtonElement).click());
  const reactionFrame = lecture.frameLocator('iframe[title="Embedded Reaction Studio"]');
  await expect(reactionFrame.getByText("2 complete batches")).toBeVisible();
  await expect(reactionFrame.getByRole("button", { name: /Replay reaction/ })).toBeEnabled();
  await expect(reactionFrame.getByRole("button", { name: "Clear reaction" })).toBeDisabled();
  await lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button").nth(0).evaluate(node => (node as HTMLButtonElement).click());
  await expect(reactionFrame.getByText("ready to react")).toBeVisible();
  await expect(reactionFrame.getByText("2 complete batches")).toHaveCount(0);
  await lecture.getByRole("navigation", { name: "Lecture transport" }).getByRole("button", { name: "Next chapter" }).evaluate(node => (node as HTMLButtonElement).click());
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("3");
  await expect(lecture.locator('iframe[title="Embedded Reaction Studio"]')).toHaveCount(0);
});
