// Structural triage only. Visual overlap and narration quality require review.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function inspectLecture(envelope) {
  const document = envelope?.document ?? envelope;
  const issues = [];
  const add = (severity, slide, message) => issues.push({ severity, slide, message });
  if (!Array.isArray(document?.slides)) {
    add("error", null, "Missing slide collection");
    return { issues, slides: 0 };
  }
  if (!document.sourceReferences?.length && !envelope?.source_references?.length)
    add("warning", null, "No source references recorded");
  for (const slide of document.slides) {
    if (!slide.notes?.trim()) add("error", slide.id, "Missing narration");
    if (slide.lecture && slide.lecture.sentences?.map(sentence => sentence.text).join("") !== slide.notes)
      add("error", slide.id, "Sentence text differs from canonical notes");
    const sentenceIds = new Set(slide.lecture?.sentences?.map(sentence => sentence.id) ?? []);
    const lineages = new Set((slide.objects ?? []).filter(object => object.type === "slide-application").map(object => object.lineageId));
    for (const cue of slide.lecture?.cues ?? []) {
      if (!sentenceIds.has(cue.sentenceId) || !lineages.has(cue.targetLineageId))
        add("error", slide.id, "Cue references a missing sentence or application");
    }
    for (const object of slide.objects ?? []) {
      if (![object.x, object.y, object.width, object.height].every(Number.isFinite) ||
          object.x < 0 || object.y < 0 || object.x + object.width > 1280 || object.y + object.height > 720)
        add("warning", slide.id, `Review bounds of ${object.id}`);
      if (object.type === "text" && object.style?.fontSize < 18)
        add("warning", slide.id, `Review small text in ${object.id}`);
    }
  }
  return { slides: document.slides.length, issues };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error("Supply a lecture JSON file");
  const report = inspectLecture(JSON.parse(readFileSync(process.argv[2], "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.issues.some(issue => issue.severity === "error")) process.exitCode = 1;
}
