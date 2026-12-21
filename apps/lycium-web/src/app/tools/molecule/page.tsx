import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import MoleculeStudio from "../../../components/Molecule/MoleculeStudio";
import ToolFrame from "../../../components/Tools/ToolFrame";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import InstrumentReturnButton from "../../../components/Sandbox/InstrumentReturnButton";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("molecule", {
  title: "Molecule Studio | 2D Lewis Structure Builder | Lycium",
  description: "Build and explore Lewis structures with atoms, bonds, lone pairs, formal charges, molecular formulas, and molar masses.",
});

export default function MoleculePage() {
  return <StandaloneStudioShell toolId="molecule"><div className="molecule-workspace">
    <a className="skip-link" href="#main-content">Skip to molecular workspace</a>
    <ToolWorkspaceHeader title="Molecule Studio" standaloneHref="/tools/molecule" /><InstrumentReturnButton tool="molecule"/>
    <main id="main-content" tabIndex={-1} className="molecule-workspace-main">
      <ToolFrame fill className="molecule-tool-frame"><MoleculeStudio /></ToolFrame>
    </main>
  </div></StandaloneStudioShell>;
}
