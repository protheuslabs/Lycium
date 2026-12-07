import { describe, expect, it } from "vitest";
import { applyParticleCommand, parseParticleCommand } from "./particleCommands";
import { initializeParticleSimulation } from "./particlePhysics";
import { parseParticleDocument } from "./particleModel";
import { createParticleTheoryDemoLecture } from "../Slideshow/particleTheoryDemoLecture";
import { resolveLectureApplicationConfig } from "../Slideshow/lectureScene";

describe("Particle Studio lecture composition", () => {
  it("ships a six-scene Kinetic Molecular Theory and Diffusion lecture", () => {
    const lecture = createParticleTheoryDemoLecture();
    expect(lecture.slides).toHaveLength(6);
    expect(lecture.slides[4]?.lecture?.cues).toHaveLength(3);
    expect(lecture.slides[4]?.objects.some(object => object.type === "slide-application" && object.applicationId === "particle-studio")).toBe(true);
  });

  it("removes a divider without resetting particles and reconstructs fixed-step seeks deterministically", () => {
    const lecture = createParticleTheoryDemoLecture(), slide = lecture.slides[4]!;
    const lineage = slide.objects.find(object => object.type === "slide-application" && object.applicationId === "particle-studio")!.lineageId;
    const initialConfig = resolveLectureApplicationConfig(slide, 0).get(lineage)!;
    const beforeOpening = resolveLectureApplicationConfig(slide, 1).get(lineage)!;
    const afterOpening = resolveLectureApplicationConfig(slide, 2).get(lineage)!;
    const afterAdvance = resolveLectureApplicationConfig(slide, 3).get(lineage)!;
    const document = parseParticleDocument(initialConfig.particleDocument), initial = initializeParticleSimulation(document);
    const beforeCommands = (beforeOpening.particleSequence as unknown[]).map(parseParticleCommand);
    const advanced = beforeCommands.reduce((state, command) => applyParticleCommand(document, state, command, document.populations), initial);
    const openCommand = parseParticleCommand((afterOpening.particleSequence as unknown[])[1]);
    const opened = applyParticleCommand(document, advanced, openCommand, document.populations);
    expect(opened.particles.map(item => item.id)).toEqual(advanced.particles.map(item => item.id));
    expect(opened.particles.map(item => [item.x, item.y, item.vx, item.vy])).toEqual(advanced.particles.map(item => [item.x, item.y, item.vx, item.vy]));
    expect(opened.divider.enabled).toBe(false);

    const run = (config: Record<string, unknown>, start: typeof initial) => (config.particleSequence as unknown[]).map(parseParticleCommand).reduce((state, command) => applyParticleCommand(document, state, command, document.populations), start);
    const firstRun = run(afterAdvance, initial);
    const rewound = run(afterOpening, initial);
    expect(rewound).toEqual(opened);
    expect(run(afterAdvance, initializeParticleSimulation(document))).toEqual(firstRun);

  });
});
