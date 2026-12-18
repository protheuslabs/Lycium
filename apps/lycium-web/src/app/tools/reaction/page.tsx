import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import ReactionStudio from "../../../components/Reaction/ReactionStudio";
import ToolFrame from "../../../components/Tools/ToolFrame";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import InstrumentReturnButton from "../../../components/Sandbox/InstrumentReturnButton";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("reaction", { title: "Reaction Studio | Balance Equations & Stoichiometry | Lycium", description: "Build and balance chemical equations, visualize limiting reactants and leftovers, and calculate stoichiometric quantities in an interactive chemistry workspace." });

export default function ReactionStudioPage() { return <StandaloneStudioShell toolId="reaction"><div className="reaction-workspace"><a className="skip-link" href="#main-content">Skip to reaction workspace</a><ToolWorkspaceHeader title="Reaction Studio" standaloneHref="/tools/reaction"/><InstrumentReturnButton tool="reaction"/><main id="main-content" tabIndex={-1} className="reaction-workspace-main"><ToolFrame fill className="reaction-tool-frame"><ReactionStudio/></ToolFrame></main></div></StandaloneStudioShell>; }
