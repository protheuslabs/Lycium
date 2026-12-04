import { createObject } from "../Blackboard/blackboardModel";
import { createAtomicDocument } from "../Atom/atomicModel";
import { createSlideshowDocument, createSlide, parseSlideshow, type SlideApplicationObject, type SlideshowObject } from "./slideshowModel";

const slides = [
  ["Atoms: the architecture of matter", "A visual introduction to nuclei, isotopes, ions, and electron structure", "GENERAL CHEMISTRY · 15 MINUTE LECTURE", "Nuclear charge determines an element. Electron structure explains much of its chemistry."],
  ["A map for today", "01  Identify the three subatomic particles\n02  Read atomic number and mass number\n03  Compare isotopes and ions\n04  Connect electrons to the periodic table", "LEARNING GOALS", "Students should be able to infer proton, neutron, and electron counts from nuclide notation."],
  ["Matter is made of atoms", "An atom has a compact nucleus surrounded by electrons. Nearly all atomic mass is concentrated in the nucleus.", "SCALE AND STRUCTURE", "The diagram is schematic: the nucleus is not drawn to scale, and electrons are represented as a distribution rather than little planets."],
  ["Three particles, three roles", "PROTON  +1 charge · in nucleus\nNEUTRON  0 charge · in nucleus\nELECTRON  −1 charge · outside nucleus", "PARTICLE ACCOUNTING", "Proton and electron charges have equal magnitude and opposite signs. A neutron is electrically neutral."],
  ["Element identity is proton count", "Atomic number  Z = number of protons\n\nChange the proton count and you have a different element.", "THE DEFINING NUMBER", "Atomic number is the defining property of an element. Chemistry Core periodic table data follows this convention."],
  ["Mass number counts nucleons", "Mass number  A = protons + neutrons\n\nNeutrons  = A − Z", "A WHOLE-NUMBER COUNT", "Mass number describes one isotope. It is distinct from the periodic table's average atomic weight."],
  ["Read isotope notation", "⁽ᴬ⁾₍Z₎X\n\nFor carbon-14:  A = 14, Z = 6\n6 protons · 8 neutrons", "NUCLIDE SYMBOL", "The superscript is mass number; the subscript is atomic number. Isotope names conventionally use element name followed by mass number."],
  ["Isotopes share an element", "Carbon-12: 6 protons + 6 neutrons\nCarbon-14: 6 protons + 8 neutrons\n\nSame Z, different A", "NEUTRON COUNT VARIES", "Isotopes are atoms of the same element with different neutron counts. This comparison does not imply equal abundance or stability."],
  ["Ions form by changing electrons", "Neutral atom: protons = electrons\nCation: fewer electrons than protons\nAnion: more electrons than protons", "NUCLEAR IDENTITY STAYS FIXED", "Ordinary ion formation changes electron number; the element remains the same because proton number is unchanged."],
  ["Count charge carefully", "Net charge = proton count − electron count\n\nMg²⁺: 12 p⁺, 10 e⁻\nCl⁻: 17 p⁺, 18 e⁻", "A USEFUL CHECK", "Charge is expressed in units of the elementary charge. For a neutral atom the signed count is zero."],
  ["Electrons occupy energy levels", "Ground-state configurations organize electrons into shells and subshells. The familiar shell picture is a useful introduction, not a literal orbit map.", "A MODEL WITH LIMITS", "Electrons are quantum-mechanical; fixed circular paths are not physically accurate. Shell totals summarize principal energy levels."],
  ["Configurations reveal patterns", "Oxygen (Z = 8)\n1s² 2s² 2p⁴\n\nThe outer 2s and 2p electrons are its valence electrons.", "FROM COUNT TO STRUCTURE", "This is the ground-state configuration for neutral oxygen. Orbital filling follows quantum rules, with known exceptions for some elements."],
  ["The periodic table is an organizing map", "Elements in a column often share valence patterns. Across a period, proton number increases one at a time.", "PATTERNS, NOT MAGIC", "Group patterns are most direct for main-group elements. Transition-metal chemistry has additional complexity."],
  ["Try the bookkeeping", "A species contains 11 protons, 12 neutrons, and 10 electrons.\n\nWhich element? What is its mass number? What is its charge?", "PAUSE AND PREDICT", "Answer: sodium (Z = 11), mass number 23, charge +1. Ask learners to explain each value from the definitions."],
  ["Takeaways and sources", "Identity → proton count\nIsotope → neutron count / mass number\nIon charge → proton count − electron count\n\nSources: OpenStax Chemistry 2e · openstax.org/details/books/chemistry-2e\nNIST Atomic Weights and Isotopic Compositions · physics.nist.gov/PhysRefData/Compositions", "ONE MODEL, THREE COUNTS", "Further reading: OpenStax Chemistry 2e, chapter 2; NIST Atomic Weights and Isotopic Compositions. Classroom diagrams are schematic."],
] as const;

export function createChemistryDemoLecture() {
  const document = createSlideshowDocument("Atomic Structure: From Nuclei to Ions");
  document.id = "chemistry-atomic-structure-demo-v1";
  document.theme = "scientific-blue";
  document.slides = slides.map(([title, body, eyebrow, notes], index) => {
    const slide = createSlide("blank", title);
    slide.id = `atomic-structure-slide-${index + 1}`;
    slide.title = title;
    slide.notes = notes;
    slide.background = index === 0 ? "#10243c" : index === 14 ? "#eef4fb" : "#ffffff";
    const light = index === 0;
    const color = light ? "#ffffff" : "#18345a";
    const addText = (text: string, x: number, y: number, width: number, height: number, fontSize: number, fontWeight: 400 | 600 | 700 = 400, fill = color) => {
      const object = createObject("text", { x, y, width, height, text, style: { stroke: fill, fill: "transparent", strokeWidth: 0, fontSize, fontWeight, opacity: 1, fontFamily: "sans-serif", textAlign: "left" } });
      slide.objects.push({ ...object, instanceId: `demo-${index}-${slide.objects.length}`, lineageId: `demo-lineage-${index}-${slide.objects.length}` } as SlideshowObject);
    };
    addText(eyebrow, 88, 72, 1050, 32, 16, 700, light ? "#9ec5ff" : "#3972b8");
    addText(title, 88, index === 0 ? 205 : 112, 1090, index === 0 ? 130 : 90, index === 0 ? 48 : 40, 700);
    addText(body, 92, index === 0 ? 365 : 255, 1080, 350, index === 0 ? 27 : 29, 400, light ? "#e4edf9" : "#26384e");
    const addCircle = (x: number, y: number, radius: number, fill: string, label?: string) => {
      const shape = createObject("ellipse", { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2, style: { stroke: "#ffffff", fill, strokeWidth: 2, opacity: 1 } });
      slide.objects.push({ ...shape, instanceId: `demo-particle-${index}-${slide.objects.length}`, lineageId: `demo-particle-line-${index}-${slide.objects.length}` } as SlideshowObject);
      if (label) addText(label, x - radius, y - 11, radius * 2, 22, 15, 700, "#ffffff");
    };
    if (index === 2) {
      addCircle(922, 436, 82, "#eaf2fd");
      const orbit = createObject("ellipse", { x: 845, y: 359, width: 154, height: 154, style: { stroke: "#5b8fd6", fill: "transparent", strokeWidth: 2, opacity: 1, dash: "dashed" } });
      slide.objects.push({ ...orbit, instanceId: "demo-atom-orbit", lineageId: "demo-atom-orbit-lineage" } as SlideshowObject);
      addCircle(895, 423, 18, "#e46f75", "p+"); addCircle(930, 444, 18, "#91a5bc", "n"); addCircle(912, 463, 18, "#e46f75", "p+"); addCircle(997, 436, 9, "#3b82f6", "e−");
      addText("Nucleus", 850, 536, 145, 28, 16, 600, light ? "#ffffff" : "#18345a");
    }
    if (index === 7) {
      addCircle(855, 410, 53, "#eaf2fd"); addCircle(1000, 410, 53, "#eaf2fd");
      for (const [cx, cy, color] of [[842, 399, "#e46f75"], [866, 419, "#e46f75"], [850, 426, "#91a5bc"], [1000, 399, "#e46f75"], [1017, 420, "#e46f75"], [983, 416, "#91a5bc"], [1000, 432, "#91a5bc"], [1000, 410, "#91a5bc"]] as const) addCircle(cx, cy, 9, color);
      addText("¹²C", 820, 486, 72, 34, 24, 700); addText("¹⁴C", 965, 486, 72, 34, 24, 700);
    }
    if (index === 11) {
      addCircle(950, 408, 38, "#e46f75", "O");
      for (const [x, y] of [[875, 408], [1025, 408], [950, 333], [950, 483]]) {
        const electron = createObject("ellipse", { x: x - 8, y: y - 8, width: 16, height: 16, style: { stroke: "#1d4ed8", fill: "#60a5fa", strokeWidth: 1, opacity: 1 } });
        slide.objects.push({ ...electron, instanceId: `demo-electron-${index}-${x}-${y}`, lineageId: `demo-electron-line-${index}-${x}-${y}` } as SlideshowObject);
      }
      addText("1s²  2s²  2p⁴", 858, 520, 184, 38, 24, 700);
    }
    if (index > 0 && index < 14) {
      const line = createObject("line", { x: 92, y: 215, width: 170, height: 3, points: [{ x: 0, y: 0 }, { x: 170, y: 0 }], style: { stroke: "#3b82f6", fill: "transparent", strokeWidth: 4, opacity: 1 } });
      slide.objects.unshift({ ...line, instanceId: `demo-rule-${index}`, lineageId: `demo-rule-lineage-${index}` } as SlideshowObject);
    }
    slide.objects.forEach((object, objectIndex) => {
      object.id = `atomic-structure-${index + 1}-object-${objectIndex + 1}`;
      object.instanceId = `atomic-structure-${index + 1}-instance-${objectIndex + 1}`;
      object.lineageId = `atomic-structure-${index + 1}-lineage-${objectIndex + 1}`;
    });
    return slide;
  });
  const periodic = createSlide("blank", "Explore element identity in the Periodic Table");
  periodic.id = "atomic-structure-slide-periodic-table";
  periodic.notes = "Select carbon in the Periodic Table. Its atomic number is six, which means every carbon atom has six protons. The table organizes elements by proton number; isotope differences come from neutron number, and ion differences come from electron number.";
  periodic.learningObjectives = ["Use atomic number in the Periodic Table to identify an element by proton count."];
  periodic.objects = [];
  const applicationStyle = { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid" as const, fontSize: 24, fontWeight: 400 as const, fontFamily: "sans-serif" as const, textAlign: "left" as const };
  periodic.objects.push({ id: "atomic-structure-periodic-table", type: "slide-application", applicationId: "periodic-table", config: { selectedSymbols: ["C"], initialTab: "properties" }, interactionMode: "interactive", permissions: { allowInteraction: true, allowAssistance: true }, x: 70, y: 7, width: 1140, height: 706, rotation: 0, layer: 0, locked: false, style: applicationStyle, instanceId: "atomic-structure-periodic-table-instance", lineageId: "atomic-structure-periodic-table-lineage" } as SlideApplicationObject);
  document.slides.push(periodic);
  const activity = createSlide("blank", "Explore an atom");
  activity.id = "atomic-structure-slide-interactive-atom";
  activity.objects = [];
  activity.notes = "Use the guided Atom Studio to build carbon-14 from carbon-12 by adding two neutrons. Check that changing neutron count changes the isotope while the element remains carbon. Then compare the proton and electron counts needed for a neutral atom. This is a deterministic bookkeeping model, not a simulation of nuclear forces or electron motion.";
  activity.learningObjectives = ["Use an interactive atomic model to distinguish element identity from isotope and ion state."];
  activity.objects.push({ id: "atomic-structure-atom-studio", type: "slide-application", applicationId: "atom-studio", config: { atomDocument: createAtomicDocument(6, 6, 6), atomMode: "guided" }, interactionMode: "interactive", permissions: { allowInteraction: true, allowAssistance: true }, x: 70, y: 7, width: 1140, height: 706, rotation: 0, layer: 0, locked: false, style: applicationStyle, instanceId: "atomic-structure-atom-instance", lineageId: "atomic-structure-atom-lineage" } as SlideApplicationObject);
  document.slides.push(activity);
  document.slides.forEach((slide, slideIndex) => slide.objects.forEach((object, objectIndex) => {
    object.id = `atomic-structure-${slideIndex + 1}-object-${objectIndex + 1}`;
    object.instanceId = `atomic-structure-${slideIndex + 1}-instance-${objectIndex + 1}`;
    object.lineageId = `atomic-structure-${slideIndex + 1}-lineage-${objectIndex + 1}`;
  }));
  document.courseAssociation = { courseId: "general-chemistry-demo", lessonId: "atomic-identity-and-isotope-notation", resourceIds: ["library-source:publication:openstax-chemistry-2015"] };
  return parseSlideshow(document);
}
