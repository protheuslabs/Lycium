import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import ToolFrame from "../../../components/Tools/ToolFrame";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

const Blackboard=dynamic(()=>import("../../../components/Blackboard/Blackboard"));
export const metadata:Metadata=withToolRobots("blackboard", {title:"Blackboard | Scientific Drawing Workspace | Lycium",description:"Create mathematical, scientific, and educational illustrations on an infinite canvas with equations, images, and Lycium instrument snapshots."});
export default function BlackboardPage(){return <StandaloneStudioShell toolId="blackboard"><div className="blackboard-workspace"><a className="skip-link" href="#main-content">Skip to Blackboard</a><ToolWorkspaceHeader title="Blackboard" standaloneHref="/tools/blackboard"/><main id="main-content" tabIndex={-1} className="blackboard-workspace-main"><ToolFrame fill className="blackboard-tool-frame"><Blackboard/></ToolFrame></main></div></StandaloneStudioShell>}
