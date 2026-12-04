import { createObject } from "../Blackboard/blackboardModel";
import { createSlideshowDocument, createSlide, parseSlideshow, type SlideApplicationObject, type SlideshowDocument, type SlideshowObject } from "./slideshowModel";

const slideContent = [
  ["Atomic mass is an isotope-weighted mean", "An element can occur as a mixture of isotopes. Each isotope contributes according to its fraction of the sample. Average atomic mass describes the sample, while mass number describes one isotope.", "One element · multiple isotopes\n\nAverage atomic mass = weighted mean"],
  ["Learning goals", "By the end, learners should be able to distinguish isotope mass from average atomic mass, calculate an isotope-weighted mean, and check whether the answer is physically reasonable.", "01  Convert percent abundance to a fraction\n02  Multiply each isotope mass by its fraction\n03  Add contributions and check the result"],
  ["Mass number and atomic mass are different", "Mass number is the integer count of protons plus neutrons for a particular nuclide. Isotopic mass is measured in atomic mass units and is not generally an exact integer. The periodic table reports a weighted average for a natural sample.", "35Cl  → one isotope\n35.45 u → representative natural-sample average"],
  ["A weighted mean uses relative abundance", "A weighted mean multiplies each value by its relative frequency before adding. Here the values are isotope masses and the weights are fractional abundances. The fractions must sum to one.", "average atomic mass = Σ (isotope mass × fractional abundance)\n\nΣ fractional abundances = 1"],
  ["Start with chlorine’s isotope data", "The representative chlorine data in this example contains chlorine-35 with mass 34.96885 u at fractional abundance 0.7576 and chlorine-37 with mass 36.96590 u at fractional abundance 0.2424. Treat these as the supplied dataset for this calculation.", "35Cl   34.96885 u   fraction 0.7576\n37Cl   36.96590 u   fraction 0.2424"],
  ["Check the abundance fractions", "Before calculating, verify the fractions sum to one. If percentages are supplied, divide each percentage by 100. The provided fractions sum to 1.0000, so they represent the full sample.", "0.7576 + 0.2424 = 1.0000\n\nThe abundance data accounts for the whole sample."],
  ["Multiply each mass by its fraction", "The more abundant chlorine-35 isotope makes the larger contribution. Keep units attached to the masses. Multiply each isotope's mass by its own abundance; do not average the two masses equally.", "34.96885 u × 0.7576 ≈ 26.4924 u\n36.96590 u × 0.2424 ≈ 8.9605 u"],
  ["Add the weighted contributions", "Adding the two contributions gives approximately 35.4529 u. With the precision appropriate to the supplied data, report about 35.45 u. The exact rounding convention should follow the precision expected in the course.", "26.4924 u + 8.9605 u ≈ 35.4529 u\n\nAverage atomic mass ≈ 35.45 u"],
  ["Check whether the answer makes sense", "A weighted mean must lie between the smallest and largest values. Because chlorine-35 is more abundant, the result should be closer to its mass than to chlorine-37. The result 35.45 u passes both checks.", "34.96885 u < 35.45 u < 36.96590 u\n\nCloser to chlorine-35, the more abundant isotope."],
  ["Use a tool, then explain the result", "Use the embedded calculator or open the scientific calculator utility to verify the arithmetic. The tool checks computation only: the learner still needs to select the correct isotope data, convert percentages correctly, and interpret the weighted mean.", "Try: (0.7576 × 34.96885) + (0.2424 × 36.96590)\n\nThen explain why the result is not 36 u."],
  ["Common errors to avoid", "Three common errors are taking an unweighted mean, using percent values such as 75.76 instead of fractions such as 0.7576, and confusing the isotope mass number with the sample average. The sum-to-one and between-the-values checks catch many mistakes.", "Do not average isotope masses equally.\nDo not use percent as a fraction.\nDo not call the average a mass number."],
  ["You can now calculate an isotope average", "The procedure is: express abundances as fractions, verify they sum to one, multiply every isotope mass by its fraction, add the contributions, and check the result against the isotope masses and relative abundances. Practice with a different two-isotope sample next.", "Fractions → products → sum → reasonableness check\n\nNext: solve a new isotope mixture independently."],
] as const;

export function createChemistryAverageMassLecture(): SlideshowDocument {
  const presentation = createSlideshowDocument("Average atomic mass: a worked visual lecture");
  presentation.id = "chemistry-average-atomic-mass-v1";
  presentation.theme = "scientific-blue";
  presentation.courseAssociation = { courseId: "general-chemistry-demo", lessonId: "average-atomic-mass", resourceIds: ["library-source:publication:openstax-chemistry-2015", "nist-isotopic-compositions-chlorine"] };
  presentation.slides = slideContent.map(([title, notes, body], index) => {
    const slide = createSlide("blank", title);
    slide.id = `average-mass-slide-${index + 1}`;
    slide.title = title;
    slide.notes = notes;
    slide.learningObjectives = ["Calculate an isotope-weighted average atomic mass and evaluate the result."];
    slide.background = index === 0 ? "#10243c" : "#ffffff";
    const ink = index === 0 ? "#ffffff" : "#18345a";
    const addText = (text: string, x: number, y: number, width: number, height: number, fontSize: number, fontWeight: 400 | 600 | 700 = 400, color = ink) => {
      const object = createObject("text", { x, y, width, height, text, style: { stroke: color, fill: "transparent", strokeWidth: 0, fontSize, fontWeight, opacity: 1, fontFamily: "sans-serif", textAlign: "left" } });
      slide.objects.push({ ...object, id: `authored-${index}-${slide.objects.length}`, instanceId: `authored-instance-${index}-${slide.objects.length}`, lineageId: `authored-lineage-${index}-${slide.objects.length}` } as SlideshowObject);
    };
    const displayIndex = index < 5 ? index + 1 : index + 2;
    addText(`GENERAL CHEMISTRY · VISUAL LESSON  ${String(displayIndex).padStart(2, "0")} / ${slideContent.length + 1}`, 76, 46, 1080, 30, 15, 700, index === 0 ? "#9ec5ff" : "#3972b8");
    addText(title, 76, 104, 1120, 82, 37, 700);
    const rightVisualSlides = [0, 2, 4, 5, 6, 7, 8].includes(index);
    addText(body, 82, 245, rightVisualSlides ? 650 : 1090, 345, 27, 400, index === 0 ? "#e4edf9" : "#26384e");
    if ([0, 2, 4].includes(index)) {
      for (const [n, color, label] of [[0, "#e46f75", "35Cl"], [1, "#64748b", "37Cl"]] as const) {
        const x = 800 + n * 112, y = 310 + n * 42;
        const circle = createObject("ellipse", { x, y, width: 72, height: 72, style: { stroke: color, fill: color, strokeWidth: 1, opacity: 1 } });
        slide.objects.push({ ...circle, id: `particle-${n}`, instanceId: `particle-instance-${n}`, lineageId: `particle-lineage-${n}` } as SlideshowObject);
        addText(label, x + 5, y + 21, 62, 28, 16, 700, "#ffffff");
      }
    }
    const addShape = (type: "line" | "rectangle" | "ellipse", x: number, y: number, width: number, height: number, fill: string, stroke = fill) => {
      const shape = createObject(type, { x, y, width, height, ...(type === "line" ? { points: [{ x: 0, y: 0 }, { x: width, y: 0 }] } : {}), style: { stroke, fill, strokeWidth: type === "line" ? 3 : 1, opacity: 1 } });
      slide.objects.push({ ...shape, id: `visual-${slide.objects.length}`, instanceId: `visual-instance-${slide.objects.length}`, lineageId: `visual-lineage-${slide.objects.length}` } as SlideshowObject);
    };
    if (index === 5) {
      addText("Fraction of sample", 790, 255, 340, 32, 17, 700, "#18345a");
      addShape("rectangle", 790, 310, 250, 54, "#e46f75");
      addShape("rectangle", 1040, 310, 80, 54, "#64748b");
      addText("75.76% · 35Cl", 800, 322, 220, 28, 16, 700, "#ffffff");
      addText("24.24%", 1045, 322, 72, 28, 13, 700, "#ffffff");
      addText("Together: 100% of the sample", 790, 382, 340, 28, 15, 600, "#3972b8");
    }
    if (index === 6) {
      addText("Weighted contribution to the mean", 790, 270, 360, 32, 17, 700, "#18345a");
      addShape("rectangle", 790, 325, 250, 46, "#e46f75");
      addShape("rectangle", 1040, 325, 84, 46, "#64748b");
      addText("26.4924 u", 800, 335, 225, 28, 15, 700, "#ffffff");
      addText("8.9605 u", 1045, 335, 76, 28, 13, 700, "#ffffff");
    }
    if (index === 7) {
      addText("Add both contributions", 790, 275, 340, 32, 17, 700, "#18345a");
      addShape("rectangle", 790, 325, 340, 62, "#eaf2fd", "#3972b8");
      addText("35.4529 u", 812, 339, 300, 35, 25, 700, "#18345a");
    }
    if (index === 8) {
      const x0 = 800, x1 = 1130, y = 350;
      addText("Weighted mean lies within the isotope masses", 790, 270, 390, 32, 17, 700, "#18345a");
      addShape("line", x0, y, x1 - x0, 0, "transparent", "#64748b");
      addShape("ellipse", x0 - 8, y - 8, 16, 16, "#e46f75");
      addShape("ellipse", x0 + (x1 - x0) * 0.2424 - 8, y - 8, 16, 16, "#3972b8");
      addShape("ellipse", x1 - 8, y - 8, 16, 16, "#64748b");
      addText("34.96885 u", x0 - 12, 380, 105, 28, 13, 600, "#18345a");
      addText("35.45 u", x0 + 45, 305, 110, 28, 15, 700, "#3972b8");
      addText("36.96590 u", x1 - 110, 380, 125, 28, 13, 600, "#18345a");
    }
    // Unique deterministic IDs; generated blank-slide placeholders are not retained.
    slide.objects = slide.objects.filter((object, objectIndex, all) => all.findIndex(other => other.id === object.id) === objectIndex);
    slide.objects.forEach((object, objectIndex) => {
      object.id = `lecture-${index + 1}-object-${objectIndex + 1}`;
      object.instanceId = `lecture-${index + 1}-instance-${objectIndex + 1}`;
      object.lineageId = `lecture-${index + 1}-lineage-${objectIndex + 1}`;
    });
    return slide;
  });
  const tableSlide = createSlide("blank", "Explore chlorine in the Periodic Table");
  tableSlide.id = "average-mass-slide-periodic-table";
  tableSlide.title = "Explore chlorine in the Periodic Table";
  tableSlide.notes = "Select chlorine in the interactive Periodic Table. Its standard atomic weight is a natural-sample weighted mean. Compare that displayed value with the isotope-specific masses from the supplied chlorine dataset. The values are related, but they answer different questions: each isotope has its own mass, while the periodic table summarizes a representative natural sample.";
  tableSlide.learningObjectives = ["Explain how an element's periodic-table atomic weight relates to its isotope masses and natural abundances."];
  const tableApplication = {
    id: "average-mass-periodic-table-object", type: "slide-application", applicationId: "periodic-table",
    config: { selectedSymbols: ["Cl"], initialTab: "properties" }, interactionMode: "interactive",
    permissions: { allowInteraction: true, allowAssistance: true }, x: 70, y: 7, width: 1140, height: 706,
    rotation: 0, layer: 0, locked: false,
    style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" },
    instanceId: "average-mass-periodic-table-instance", lineageId: "average-mass-periodic-table-lineage",
  } as SlideApplicationObject;
  tableSlide.objects = [tableApplication];
  presentation.slides.splice(5, 0, tableSlide);
  return parseSlideshow(presentation);
}
