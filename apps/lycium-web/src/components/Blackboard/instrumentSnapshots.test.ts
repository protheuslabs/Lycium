import { describe, expect, it } from "vitest";
import { ATOM_EXAMPLES } from "../Atom/atomicModel";
import { MOLECULE_EXAMPLES } from "../Molecule/moleculeModel";
import { captureInstrumentDocument } from "./instrumentSnapshots";

describe("native scientific document captures", () => {
  it("renders Atom Studio's shared particle layout and preserves the atomic source document", () => {
    const source = ATOM_EXAMPLES.carbon12;
    const capture = captureInstrumentDocument("atom", source);
    expect(capture.svg).toContain("atom-nucleus-field");
    expect(capture.svg).toContain("atom-shell");
    expect(capture.svg).toContain(".atom-position{transform:translate(var(--atom-x),var(--atom-y))}");
    expect(capture.svg).toContain("particle-shading-");
    expect(capture.renderOptions.renderer).toBe("atom-studio:AtomicDiagram");
    expect(capture.sourceDocument).toEqual(source);
  });

  it("renders Molecule Studio's diagram component and preserves the molecular source document", () => {
    const source = MOLECULE_EXAMPLES.water;
    const capture = captureInstrumentDocument("molecule", source);
    expect(capture.svg).toContain("molecule-diagram-bond");
    expect(capture.svg).toContain("molecule-diagram-atom");
    expect(capture.svg).toContain("particle-shading-");
    expect(capture.renderOptions.renderer).toBe("molecule-studio:MoleculeDiagram");
    expect(capture.sourceDocument).toEqual(source);
  });
});
