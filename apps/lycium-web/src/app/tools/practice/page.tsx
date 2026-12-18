import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import PracticeWorkspace from "../../../components/Practice/PracticeWorkspace";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("practice", { title: "Practice | Lycium" });

export default function PracticePage() {
  return <StandaloneStudioShell toolId="practice"><PracticeWorkspace standaloneHref="/tools/practice" /></StandaloneStudioShell>;
}
