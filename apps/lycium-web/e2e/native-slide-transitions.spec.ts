import { expect, test } from "@playwright/test";
import { createBlackboardDocument, createObject } from "../src/components/Blackboard/blackboardModel";

const base = "/Lycium/embed/";
const carbon = { version: 1, protons: 6, neutrons: 6, electrons: 6, orbitalSource: "generated", orbitals: [{ subshell: "1s", orbitals: [["up", "down"]] }, { subshell: "2s", orbitals: [["up", "down"]] }, { subshell: "2p", orbitals: [["up"], ["up"], ["up"]] }] };
const oxygen = { version: 1, protons: 8, neutrons: 10, electrons: 8, orbitalSource: "generated", orbitals: [{ subshell: "1s", orbitals: [["up", "down"]] }, { subshell: "2s", orbitals: [["up", "down"]] }, { subshell: "2p", orbitals: [["up", "down"], ["up"], ["up"]] }] };

async function mountEmbedded(page: import("@playwright/test").Page, applicationId: string, config: unknown) {
  await page.goto(`${base}${applicationId}`);
  await page.evaluate(({ applicationId, config }) => {
    const frame = document.createElement("iframe");
    frame.title = "Native app under test";
    frame.src = `${location.origin}${location.pathname}`;
    frame.onload = () => window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow || event.data?.type !== "ready" || event.data?.applicationId !== applicationId) return;
      frame.contentWindow?.postMessage({ protocol: 1, type: "initialize", applicationId, config, permissions: { allowInteraction: false, allowAssistance: false }, theme: "light" }, location.origin);
    });
    document.body.append(frame);
    (window as Window & { __testFrame?: HTMLIFrameElement }).__testFrame = frame;
  }, { applicationId, config });
  return page.frameLocator("iframe[title='Native app under test']");
}

test("Blackboard transitions reveal a newly authored stroke and settle on the target document", async ({ page }) => {
  const first = createBlackboardDocument("Progressive stroke");
  first.settings.background = "whiteboard";
  const frame = await mountEmbedded(page, "blackboard", { blackboardDocument: first });
  await expect(frame.locator(".blackboard-embed-reader svg")).toBeVisible();
  const target = structuredClone(first);
  target.objects.push(createObject("stroke", { id: "revealed-stroke", x: 90, y: 120, width: 190, height: 95, points: [{ x: 0, y: 95 }, { x: 95, y: 0 }, { x: 190, y: 95 }], style: { stroke: "#316bb5", strokeWidth: 5 } }));
  await page.evaluate(target => (window as Window & { __testFrame?: HTMLIFrameElement }).__testFrame?.contentWindow?.postMessage({ protocol: 1, type: "transition-to", applicationId: "blackboard", config: { blackboardDocument: target }, transitionId: "derive-2" }, location.origin), target);
  const stroke = frame.locator(".blackboard-transition-stroke path");
  await expect(stroke).toBeVisible();
  await expect(stroke).toHaveAttribute("pathLength", "1");
  await expect(frame.locator(".blackboard-embed-reader svg g")).toHaveCount(1);
  await expect(frame.locator(".blackboard-transition-stroke")).toHaveCount(0, { timeout: 2_000 });
  await expect(frame.locator('.blackboard-embed-reader svg path[stroke="#316bb5"]')).toHaveCount(1);
});

test("Atom Studio transitions to the exact next valid configuration without replacing its iframe", async ({ page }) => {
  const frame = await mountEmbedded(page, "atom-studio", { atomDocument: carbon, atomMode: "guided" });
  await expect(frame.locator(".atom-studio")).toBeVisible();
  const iframe = page.locator("iframe[title='Native app under test']");
  const originalTimeOrigin = await frame.locator(".atom-studio").evaluate(element => element.ownerDocument.defaultView?.performance.timeOrigin);
  await page.evaluate(target => (window as Window & { __testFrame?: HTMLIFrameElement }).__testFrame?.contentWindow?.postMessage({ protocol: 1, type: "transition-to", applicationId: "atom-studio", config: { atomDocument: target, atomMode: "guided" }, transitionId: "oxygen-state" }, location.origin), oxygen);
  await expect(frame.locator(".atom-count-controls > div").nth(0).locator("b")).toHaveText("8");
  await expect(frame.locator(".atom-count-controls > div").nth(1).locator("b")).toHaveText("10");
  await expect(frame.locator(".atom-count-controls > div").nth(2).locator("b")).toHaveText("8");
  await expect(iframe).toHaveCount(1);
  expect(await frame.locator(".atom-studio").evaluate(element => element.ownerDocument.defaultView?.performance.timeOrigin)).toBe(originalTimeOrigin);
});
