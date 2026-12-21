// Rebuild the review candidate from the immutable, previously published revision.
// This does not change course references or publish an approval decision.
import { readFileSync, writeFileSync } from "node:fs";

const directory = "apps/lycium-web/public/educational-artifacts/chemistry-average-atomic-mass-v1";
const previous = JSON.parse(readFileSync(`${directory}/2.json`, "utf8"));
const candidate = structuredClone(previous);
candidate.revision = 3;
candidate.visibility = "private";
candidate.discoverable = false;
candidate.metadata = {
  ...candidate.metadata,
  authorship: "codex-supervised-revision",
  reviewStatus: "editorial-review-required",
  derivedFromRevision: 2,
};
const slides = candidate.document.slides;
candidate.document.sourceReferences = structuredClone(candidate.source_references);
candidate.document.sourceReferences = candidate.document.sourceReferences.map(reference =>
  reference.sourceId === "nist-isotopic-compositions-chlorine" ? {
    ...reference,
    title: "NIST, Atomic Weights and Isotopic Compositions for Chlorine",
    url: "https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=Cl",
    location: "Chlorine-35 and chlorine-37 rows; rounded masses and representative fractions",
  } : reference
);
const course = JSON.parse(readFileSync("apps/lycium-web/src/courseData/persistentDemoCourse.json", "utf8"));
candidate.document.sourceReferences = candidate.document.sourceReferences.map(reference => {
  const record = course.sourceRecords.find(source => source.id === reference.sourceId);
  return record ? { ...record, ...reference } : reference;
});
candidate.source_references = structuredClone(candidate.document.sourceReferences);
const scripts = [
  [
    "Look at the number under chlorine in a periodic table: about 35.45. No chlorine atom has a mass number of 35.45. The number describes a mixture, and our task is to explain how the mixture produces it.",
    "Imagine a sample containing many chlorine atoms. Some are chlorine-35 and some are chlorine-37. Both are chlorine because both have seventeen protons. Their neutron counts differ, so their masses differ too.",
    "By the end, you should be able to turn isotope abundances into fractions, calculate a weighted mean, and use the isotope masses to check whether your result is plausible. First, predict whether the average should sit halfway between the two masses."
  ],
  [
    "There are three checkpoints in this calculation. First identify what each number describes. A mass number counts nucleons in one isotope; an isotopic mass is a measured mass in atomic mass units.",
    "Next, use the fraction of atoms of each isotope as its weight. A weight is a share of the sample, not an extra mass. Finally add the weighted contributions and check the result.",
    "Keep the units visible. Fractions have no units, so multiplying a mass by a fraction still gives a mass. We will use this check to distinguish a sensible answer from a calculator entry error."
  ],
  [
    "Read the superscript in chlorine-35 as a mass number. Chlorine has atomic number seventeen, so chlorine-35 has eighteen neutrons. Chlorine-37 has twenty neutrons. The proton count stays the same in both.",
    "The measured masses shown here are 34.96885 and 36.96590 atomic mass units. They are close to the respective mass numbers but are not identical to them. A mass number is a count, whereas a measured mass is a physical quantity.",
    "The diagram is schematic and is not a measurement of nuclear size. Use it to track which particle count changes. If a sample contains both isotopes, neither mass number alone describes the sample average."
  ],
  [
    "An ordinary average gives each listed value equal influence. That would be appropriate only if the two isotopes occurred equally often. In this sample they do not.",
    "Imagine sorting one hundred atoms into two groups. Roughly seventy-six would be chlorine-35 and twenty-four would be chlorine-37. The more common isotope therefore pulls the average toward its own mass.",
    "The general rule is to multiply each isotopic mass by its fractional abundance and add the products. For two isotopes this is mass one times fraction one plus mass two times fraction two. The fractions must account for the whole sample."
  ],
  [
    "Here are the values we will actually calculate with. Chlorine-35 has mass 34.96885 atomic mass units and fractional abundance 0.7576. Chlorine-37 has mass 36.96590 atomic mass units and fractional abundance 0.2424.",
    "Notice that the labels thirty-five and thirty-seven are mass numbers, not the values to substitute for the measured masses. Using the integer labels can give a rough estimate, but it loses the precision supplied in the data.",
    "Before continuing, predict which term will contribute more to the average. The heavier isotope has a larger individual mass, but the lighter isotope is much more abundant. The abundance difference dominates here."
  ],
  [
    "The periodic table reports a representative atomic weight, not the mass of a single chlorine atom. Select chlorine in a periodic table and compare its displayed value with the isotope masses we have just used.",
    "A natural sample can vary in isotopic composition. A standard atomic weight summarizes representative terrestrial material, and some elements have a standard atomic-weight interval. Our calculation uses one specified set of abundances.",
    "The table is a useful check, but it does not replace the calculation. If you are given a different mixture, use its supplied fractions. The average can change even though the element remains chlorine."
  ],
  [
    "Percent means per hundred. Divide 75.76 percent by one hundred to obtain 0.7576. Divide 24.24 percent by one hundred to obtain 0.2424.",
    "Add the fractions before multiplying. Their sum is 1.0000, so the entire sample is represented. If the sum is far from one, check for a missing isotope or a percent entered as a fraction.",
    "Predict what would happen if we used 75.76 instead of 0.7576. The contribution would be one hundred times too large. A range check at the end would expose that mistake."
  ],
  [
    "Now multiply the mass of chlorine-35 by its fraction. The product is approximately 26.4924 atomic mass units. This is its contribution to the average, not the mass of a chlorine-35 atom.",
    "For chlorine-37, multiply 36.96590 by 0.2424. The contribution is approximately 8.9605 atomic mass units. Although this isotope is heavier, its smaller share makes its contribution smaller.",
    "Keep extra digits during the calculation and round at the end. Check that each contribution is below the corresponding isotope mass, because each fraction is less than one."
  ],
  [
    "Add the two contributions. Using the unrounded products gives 35.45293492 atomic mass units. Rounded to two decimal places, that is 35.45.",
    "The answer is a weighted mean, so it describes the sample. It does not mean that individual atoms have that exact mass. One atom is still one isotope or the other.",
    "If you had simply averaged the two masses, you would obtain about 35.97. That would imply equal abundances. Our data instead contain about three times as much chlorine-35, so the mean should be nearer the lower mass."
  ],
  [
    "A weighted mean with nonnegative fractions that sum to one must lie between the smallest and largest masses. Here 35.45 lies between 34.96885 and 36.96590.",
    "The result is also closer to chlorine-35. Along the interval between the masses, its position is about 24 percent of the way from chlorine-35 toward chlorine-37. That distance corresponds to the heavier isotope's fraction.",
    "These checks do not prove every digit is correct. They do catch common errors such as using percentages directly, swapping the weights, or reporting a value outside the possible range."
  ],
  [
    "Try a new, hypothetical mixture. Its two isotope masses are 20.0 and 22.0 atomic mass units, with fractions 0.8 and 0.2. Pause and predict where the mean will lie.",
    "Multiply 20.0 by 0.8 to get 16.0, and 22.0 by 0.2 to get 4.4. Adding gives 20.4 atomic mass units. The mean is only one fifth of the way from 20.0 to 22.0.",
    "If the heavier isotope instead made up half the sample, the mean would be 21.0. Explain why before checking with a calculator. A calculator can check arithmetic, but it cannot choose the correct weights for you."
  ],
  [
    "Consider three mistakes. First, taking the midpoint gives equal influence to both isotopes. That is only justified for equal fractions. Second, entering raw percentages makes the result one hundred times too large.",
    "Third, treating the average as a mass number confuses a sample statistic with a count of protons and neutrons. Mass numbers are integers. The weighted mean need not be.",
    "To diagnose your own work, ask three questions. Do the fractions add to one? Is the result between the isotope masses? For two distinct isotope masses, is it closer to the mass of the more abundant isotope, or exactly halfway if the fractions are equal? Return to the original data if any answer is no."
  ],
  [
    "Let us collect the method. Identify the isotope masses and abundances. Convert percentages into fractions and check that they sum to one. Multiply each mass by its fraction, then add the products.",
    "For chlorine, the result from these data is approximately 35.45 atomic mass units. The value lies between the two isotope masses and nearer the more abundant isotope.",
    "Next, try a new mixture with different abundances. Predict the direction of the change before calculating. If more of the heavier isotope replaces the lighter one, the weighted mean increases. Explain why without relying on the calculator."
  ],
];
if (slides.length !== scripts.length) throw new Error("Unexpected source revision");
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
function lectureFor(parts, prefix) {
  const sentences = Array.from(segmenter.segment(parts.join(" ")), part => part.segment);
  return { sentences: sentences.map((text, index) => ({ id: `${prefix}-${index + 1}`, text })), cues: [] };
}
for (const [index, slide] of slides.entries()) {
  const parts = scripts[index];
  slide.notes = parts.join(" ");
  slide.lecture = lectureFor(parts, `${slide.id}-script`);
}
const transfer = slides.find(slide => slide.id === "average-mass-slide-10");
transfer.title = "Try a second weighted mean";
transfer.objects[1].text = transfer.title;
transfer.objects[2].text = "Hypothetical mixture\n\n20.0 u × 0.8 = 16.0 u\n22.0 u × 0.2 = 4.4 u\n\nMean = 20.4 u";
// A transfer problem reverses the relationship instead of repeating the
// chlorine arithmetic. Reuse the editable number-line scene.
const inverse = structuredClone(slides.find(slide => slide.id === "average-mass-slide-9"));
inverse.id = "average-mass-inverse";
inverse.title = "Infer a fraction from the mean";
const inverseScript = [
  "Now reverse the question. Suppose the same hypothetical masses are 20.0 and 22.0 atomic mass units, but only the mean, 20.4, is known. What fraction is the heavier isotope? The mean is 0.4 units above the lighter mass, across a total interval of 2.0 units.",
  "Divide the distance from the lighter mass by the full interval. That gives 0.4 divided by 2.0, or 0.2. The heavier fraction is 0.2 and the lighter fraction is 0.8. This shortcut works for a mixture with exactly two isotope masses.",
  "Check by multiplying each mass by its fraction and adding. The result returns to 20.4. With three unknown fractions, a single mean generally cannot determine every fraction. Additional information would be needed."
];
inverse.notes = inverseScript.join(" ");
inverse.lecture = lectureFor(inverseScript, "inverse");
inverse.objects[1].text = inverse.title;
inverse.objects[2].text = "Heavier fraction = (20.4 − 20.0) / (22.0 − 20.0)\n\n= 0.2";
for (const object of inverse.objects.slice(3)) {
  if (object.text === "Weighted mean lies within the isotope masses") object.text = "Position within the mass interval";
  if (object.text === "34.96885 u") object.text = "20.0 u";
  if (object.text === "36.96590 u") object.text = "22.0 u";
  if (object.text === "35.45 u") { object.text = "20.4 u"; object.x = 820; }
  if (object.type === "ellipse" && Math.abs(object.x - 871.992) < 0.01) object.x = 858;
}
inverse.objects.forEach((object, index) => {
  object.id = `inverse-object-${index}`;
  object.instanceId = `inverse-instance-${index}`;
  object.lineageId = `inverse-lineage-${index}`;
});
slides.splice(slides.indexOf(transfer) + 1, 0, inverse);
// Preserve the existing course's thirteen chapter slots. The closing scene
// incorporates the error checks from the removed standalone warning scene.
const errors = slides.find(slide => slide.id === "average-mass-slide-11");
const closing = slides.find(slide => slide.id === "average-mass-slide-12");
closing.notes = errors.notes + " " + closing.notes;
closing.lecture.sentences = [
  ...errors.lecture.sentences.map((sentence, index, all) => ({ ...sentence, id: "closing-" + sentence.id, text: sentence.text + (index === all.length - 1 ? " " : "") })),
  ...closing.lecture.sentences.map(sentence => ({ ...sentence, id: "closing-" + sentence.id })),
];
closing.objects[2].text = "Check the weights → multiply → add\n\nCheck the range and the more abundant isotope.";
slides.splice(slides.indexOf(errors), 1);
slides.forEach((slide, index) => {
  const counter = slide.objects.find(object => object.type === "text" && object.text.startsWith("GENERAL CHEMISTRY · VISUAL LESSON"));
  if (counter) counter.text = `GENERAL CHEMISTRY · VISUAL LESSON  ${String(index + 1).padStart(2, "0")} / ${slides.length}`;
});
// The opening scene uses a dark background. Its old dark labels were
// invisible in the rendered player. Enlarge the native diagrams and restore
// label contrast without changing the underlying atomic documents.
for (const id of ["average-mass-slide-1", "average-mass-slide-3", "average-mass-slide-5"]) {
  const slide = slides.find(item => item.id === id);
  const diagrams = slide.objects.filter(object => object.type === "instrument");
  const labels = slide.objects.filter(object => object.type === "text" && /· 17 p,/.test(object.text));
  diagrams.forEach((object, index) => Object.assign(object, {
    x: 716 + index * 245, y: 245, width: 235, height: 195,
  }));
  labels.forEach((object, index) => {
    Object.assign(object, { x: 716 + index * 245, y: 455, width: 235, height: 40 });
    object.style.fontSize = 20;
    if (id === "average-mass-slide-1") object.style.stroke = "#e4edf9";
  });
}
const sum = slides.find(slide => slide.id === "average-mass-slide-8");
const resultLabel = sum.objects.find(object => object.text === "35.4529 u");
if (resultLabel) resultLabel.style.stroke = "#18345a";
// Compose a few distinct, editable visual scenes. These are native Slideshow
// text and rectangle objects, not flattened screenshots.
const textTemplate = sum.objects.find(object => object.type === "text");
const boxTemplate = sum.objects.find(object => object.type === "rectangle");
function scene(id, title, dark = false) {
  const slide = slides.find(item => item.id === id);
  slide.title = title;
  slide.background = dark ? "#10243c" : "#ffffff";
  slide.objects = [];
  const push = object => {
    const index = slide.objects.length;
    slide.objects.push({ ...object, id: `${id}-scene-${index}`,
      instanceId: `${id}-scene-instance-${index}`, lineageId: `${id}-scene-lineage-${index}`, layer: index });
  };
  const text = (value, x, y, width, height, size, color = "#18345a", weight = 600) =>
    push({ ...structuredClone(textTemplate), text: value, x, y, width, height,
      style: { ...textTemplate.style, stroke: color, fontSize: size, fontWeight: weight } });
  const box = (x, y, width, height, fill) =>
    push({ ...structuredClone(boxTemplate), x, y, width, height,
      style: { ...boxTemplate.style, fill, stroke: fill, strokeWidth: 0 } });
  text("GENERAL CHEMISTRY  /  ATOMIC MASS", 76, 38, 1100, 30, 18, dark ? "#9ec5ff" : "#3972b8", 700);
  text(title, 76, 88, 1120, 72, 40, dark ? "#ffffff" : "#18345a", 700);
  return { text, box };
}
{
  const { text, box } = scene("average-mass-slide-1", "Why is chlorine’s atomic weight not 35?", true);
  text("35.45", 92, 210, 590, 140, 112, "#ffffff", 700);
  text("Representative atomic weight", 96, 360, 590, 48, 28, "#9ec5ff");
  box(720, 245, 420, 15, "#3972b8");
  text("³⁵Cl", 720, 290, 180, 65, 48, "#ffffff", 700);
  text("³⁷Cl", 950, 290, 180, 65, 48, "#ffffff", 700);
  text("17 p · 18 n", 720, 360, 210, 44, 24, "#e4edf9");
  text("17 p · 20 n", 950, 360, 210, 44, 24, "#e4edf9");
  text("Same element. Different isotopes.", 96, 550, 1000, 56, 30, "#e4edf9");
}
{
  const { text, box } = scene("average-mass-slide-2", "Three checks for a weighted mean");
  for (const [index, label] of ["Identify the masses", "Weight by abundance", "Check the result"].entries()) {
    const x = 76 + index * 380;
    box(x, 225, 345, 8, "#3972b8");
    text(`0${index + 1}`, x, 255, 300, 76, 52, "#3972b8", 700);
    text(label, x, 354, 345, 90, 29);
  }
  text("A fraction has no units. Each weighted contribution is still a mass.", 76, 550, 1120, 70, 25);
}
{
  const { text, box } = scene("average-mass-slide-4", "Abundance determines the weight");
  text("Average mass = Σ (isotope mass × fractional abundance)", 76, 200, 1120, 70, 32);
  box(76, 320, 840, 76, "#3972b8");
  box(916, 320, 280, 76, "#b45359");
  text("75.76%  ·  ³⁵Cl", 100, 336, 740, 46, 28, "#ffffff", 700);
  text("24.24%  ·  ³⁷Cl", 930, 338, 255, 44, 23, "#ffffff", 700);
  text("The more abundant isotope pulls the mean toward its mass.", 76, 475, 1100, 90, 28);
}
{
  const { text, box } = scene("average-mass-slide-8", "Add the weighted contributions");
  text("26.4924 u  +  8.9605 u", 76, 220, 1120, 90, 46);
  box(76, 335, 1120, 110, "#e5effb");
  text("≈ 35.4529 u", 105, 353, 1050, 78, 50, "#18345a", 700);
  text("Report ≈ 35.45 u for this example.", 76, 505, 1100, 70, 28);
}
{
  const { text, box } = scene("average-mass-slide-10", "Try a second weighted mean");
  text("Hypothetical mixture  ·  predict before calculating", 76, 190, 1120, 55, 26);
  box(76, 280, 880, 62, "#3972b8");
  box(956, 280, 220, 62, "#b45359");
  text("80%  ·  20.0 u", 100, 290, 760, 46, 27, "#ffffff", 700);
  text("20%  ·  22.0 u", 970, 292, 205, 45, 22, "#ffffff", 700);
  text("0.8 × 20.0 + 0.2 × 22.0 = 20.4 u", 76, 420, 1120, 78, 35, "#18345a", 700);
  text("The mean is closer to 20.0 u.", 76, 530, 1100, 60, 27);
}
// The authored diagrams remain editable native objects. Keep the periodic-table
// application passive in lecture mode; the player enforces that boundary.
candidate.document.authoringMetadata = {
  ...candidate.document.authoringMetadata,
  reviewStatus: "editorial-review-required",
  revisionPurpose: "Source-grounded narration and linear worked-example review",
};
// Replace the arithmetic slide with a native Blackboard reveal. Each cue
// supplies a complete editable document so seeking restores the exact step.
const worked = slides.find(slide => slide.id === "average-mass-slide-7");
if (!worked) throw new Error("Missing worked calculation");
const template = JSON.parse(readFileSync(
  "apps/lycium-web/public/educational-artifacts/chem1210-electronic-structure-periodicity-v1/2.json", "utf8"
)).document.slides.flatMap(slide => slide.objects).find(object => object.applicationId === "blackboard");
if (!template) throw new Error("Missing native Blackboard template");
const board = structuredClone(template.config.blackboardDocument);
board.id = "chlorine-weighted-products";
board.title = "Weighted contributions";
const textStyle = { stroke: "#18345a", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 32, fontWeight: 600, fontFamily: "sans-serif", textAlign: "left" };
const rows = [
  ["Multiply mass by fraction", 72, 70, 1000, 50, 30],
  ["³⁵Cl     34.96885 u × 0.7576", 72, 190, 1000, 60, 32],
  ["≈ 26.4924 u", 700, 250, 420, 60, 32],
  ["³⁷Cl     36.96590 u × 0.2424", 72, 360, 1000, 60, 32],
  ["≈ 8.9605 u", 700, 420, 420, 60, 32],
  ["Add the contributions  →  35.4529 u", 72, 570, 1050, 65, 32],
];
board.objects = rows.map(([text, x, y, width, height, fontSize], index) => ({
  id: `chlorine-step-${index}`, type: "text", text, x, y, width, height,
  rotation: 0, layer: index, locked: false, style: { ...textStyle, fontSize },
}));
const application = structuredClone(template);
Object.assign(application, {
  id: "chlorine-board", instanceId: "chlorine-board-instance",
  lineageId: "chlorine-board-lineage", x: 90, y: 160, width: 1100, height: 540,
  interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false },
});
const step = count => ({ ...structuredClone(board), objects: structuredClone(board.objects.slice(0, count)) });
application.config = { blackboardDocument: step(2) };
worked.objects = [application];
const cueAt = phrase => {
  const sentence = worked.lecture.sentences.find(item => item.text.startsWith(phrase));
  if (!sentence) throw new Error(`Missing cue phrase ${phrase}`);
  return sentence.id;
};
worked.lecture.cues = [
  { sentenceId: cueAt("For chlorine-37"), targetLineageId: application.lineageId, state: { blackboardDocument: step(5) } },
  { sentenceId: cueAt("Keep extra digits"), targetLineageId: application.lineageId, state: { blackboardDocument: step(6) } },
];
writeFileSync("docs/course-production/drafts/average-atomic-mass-revision-3.json", JSON.stringify(candidate, null, 2) + "\n");
