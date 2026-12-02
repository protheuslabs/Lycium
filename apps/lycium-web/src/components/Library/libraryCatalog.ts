import type { LibraryCatalogManifest, LibraryContentNode, LibraryPublication } from "@lycium/contracts";

const bookUrl = "https://louis.pressbooks.pub/chemistry1/";
const sourceNode = (slug: string) => `${bookUrl}chapter/${slug}/`;
const section = (id: string, title: string, slug: string): LibraryContentNode => ({ id, stableAnchor: id, title, kind: "section", sourceUrl: sourceNode(slug), attribution: "OpenStax content adapted for the LOUIS edition" });

export const generalChemistryPublication: LibraryPublication = {
  id: "louis-general-chemistry-science-majors",
  title: "General Chemistry",
  subtitle: "For Science Majors",
  authors: ["Allison Soult", "Andrew Eklund", "Carol Martinez", "Don Frantz", "Donald Carpenetti", "Edward J. Neth", "Emad El-Giar", "George Kaminski", "Jason Powell", "Jennifer Look", "Klaus Theopold", "Mark Blaser", "Paul Flowers", "Paul Hooker", "Richard Langley", "Simon Bott", "Thomas Sorensen", "Troy Milliken", "Vicki Moravec", "William R. Robinson"],
  editors: ["Conrad Jones", "Esperanza Zenon", "John B. Hopkins", "Soma Mukherjee", "Yu Wang"],
  publisher: "LOUIS: The Louisiana Library Network",
  publishedAt: "2022-08-01",
  subjects: ["Chemistry"],
  tags: ["general chemistry", "atoms", "molecules", "stoichiometry", "open textbook"],
  language: "en",
  academicLevel: "College and dual enrollment",
  sourceUrl: bookUrl,
  license: {
    identifier: "CC-BY-4.0",
    name: "Creative Commons Attribution 4.0 International",
    url: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "General Chemistry. Copyright © 2022 by LOUIS: The Louisiana Library Network. Licensed under CC BY 4.0, except where otherwise noted.",
    exceptions: [{ scope: "Some adapted OpenStax figures and chapter assets", license: "CC BY-NC-SA 4.0", note: "Asset-level attribution and license must be checked before local redistribution." }],
  },
  editionIds: ["louis-general-chemistry-2022"],
};

const chapters: LibraryContentNode[] = [
  { id: "gc-chapter-1", stableAnchor: "chapter-1-essential-ideas", title: "Chapter 1: Essential Ideas", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-1-essential-ideas/`, children: [section("gc-ch1-1-1", "Chemistry in Context (1.1)", "chemistry-in-context-1-1"), section("gc-ch1-1-2", "Phases and Classification of Matter (1.2)", "phases-and-classification-of-matter-1-2"), section("gc-ch1-1-3", "Physical and Chemical Properties (1.3)", "physical-and-chemical-properties-1-3"), section("gc-ch1-1-4", "Measurements (1.4)", "measurements-1-4"), section("gc-ch1-1-5", "Measurement Uncertainty, Accuracy, and Precision (1.5)", "measurement-uncertainty-accuracy-and-precision-1-5"), section("gc-ch1-1-6", "Mathematical Treatment of Measurement Results (1.6)", "mathematical-treatment-of-measurement-results-1-6")] },
  { id: "gc-chapter-2", stableAnchor: "chapter-2-atoms-molecules-and-ions", title: "Chapter 2: Atoms, Molecules, and Ions", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-2-atoms-molecules-and-ions/`, children: [section("gc-ch2-2-1", "Early Ideas in Atomic Theory (2.1)", "early-ideas-in-atomic-theory-2-1"), section("gc-ch2-2-2", "Evolution of Atomic Theory (2.2)", "evolution-of-atomic-theory-2-2"), section("gc-atomic-structure-2-3", "Atomic Structure and Symbolism (2.3)", "atomic-structure-and-symbolism-2-3"), section("gc-ch2-2-4", "Chemical Formulas (2.4)", "chemical-formulas-2-4")] },
  { id: "gc-chapter-3", stableAnchor: "chapter-3-electronic-structure-and-periodic-properties", title: "Chapter 3: Electronic Structure and Periodic Properties of Elements", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-3/`, children: [section("gc-ch3-3-1", "Electromagnetic Energy (3.1)", "electromagnetic-energy"), section("gc-ch3-3-2", "The Bohr Model (3.2)", "the-bohr-model"), section("gc-ch3-3-3", "Development of Quantum Theory (3.3)", "development-of-quantum-theory"), section("gc-electron-configurations-3-4", "Electronic Structure of Atoms (Electron Configurations) (3.4)", "electronic-structure-of-atoms-electron-configurations"), section("gc-ch3-3-5", "Periodic Variations in Element Properties (3.5)", "periodic-variations-in-element-properties"), section("gc-ch3-3-6", "The Periodic Table (3.6)", "the-periodic-table"), section("gc-ch3-3-7", "Molecular and Ionic Compounds (3.7)", "molecular-and-ionic-compounds")] },
  { id: "gc-chapter-4", stableAnchor: "chapter-4-chemical-bonding-and-molecular-geometry", title: "Chapter 4: Chemical Bonding and Molecular Geometry", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-4/` },
  { id: "gc-chapter-5", stableAnchor: "chapter-5-advanced-theories-of-bonding", title: "Chapter 5: Advanced Theories of Bonding", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-5/` },
  { id: "gc-chapter-6", stableAnchor: "chapter-6-composition-of-substances-and-solutions", title: "Chapter 6: Composition of Substances and Solutions", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-6/` },
  { id: "gc-chapter-7", stableAnchor: "chapter-7-stoichiometry-of-chemical-reactions", title: "Chapter 7: Stoichiometry of Chemical Reactions", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-7/` },
  { id: "gc-chapter-8", stableAnchor: "chapter-8-gases", title: "Chapter 8: Gases", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-8/` },
  { id: "gc-chapter-9", stableAnchor: "chapter-9-thermochemistry", title: "Chapter 9: Thermochemistry", kind: "chapter", sourceUrl: `${bookUrl}part/chapter-9/` },
];

export const generalChemistryEdition = {
  id: "louis-general-chemistry-2022",
  publicationId: generalChemistryPublication.id,
  version: "LOUIS 2022 edition",
  publishedAt: "2022-08-01",
  sourceUrl: bookUrl,
  language: "en",
  academicLevel: "College and dual enrollment",
  content: chapters,
  assets: [],
  importReport: { status: "partial" as const, nodeCount: 26, passageCount: 0, assetCount: 0, warnings: ["Verified publication metadata and a partial chapter outline are cataloged; the structured EPUB export was unavailable during this import attempt.", "No textbook passage text or figures have been copied into the local edition.", "Some individual source assets use licenses other than the book-wide CC BY 4.0 license and require per-asset review."] },
};

export const libraryManifest: LibraryCatalogManifest = {
  contractVersion: "library-v1",
  publications: [generalChemistryPublication],
  editions: [generalChemistryEdition],
};
