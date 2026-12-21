import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import { Suspense } from "react";
import ToolFrame from "../../../components/Tools/ToolFrame";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import InstrumentReturnButton from "../../../components/Sandbox/InstrumentReturnButton";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";
import AtomStudioFromQuery from "./AtomStudioFromQuery";

export const metadata: Metadata = withToolRobots("atom", {
  title: "Atom Studio | Atomic Structure & Electron Configuration | Lycium",
  description: "Construct atoms, isotopes, ions, electron configurations, and orbital box diagrams in an interactive scientific workspace.",
});

export default function AtomStudioPage() {
  return (
    <StandaloneStudioShell toolId="atom">
      <div className="atom-workspace">
        <a className="skip-link" href="#main-content">Skip to atomic workspace</a>
        <ToolWorkspaceHeader title="Atom Studio" standaloneHref="/tools/atom" />
        <InstrumentReturnButton tool="atom" />
        <main id="main-content" tabIndex={-1} className="atom-workspace-main">
          <ToolFrame fill className="atom-tool-frame">
            <Suspense fallback={null}>
              <AtomStudioFromQuery />
            </Suspense>
          </ToolFrame>
        </main>
      </div>
    </StandaloneStudioShell>
  );
}
