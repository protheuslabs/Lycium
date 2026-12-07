import type { Metadata } from "next";
import PracticeWorkspace from "../../../components/Practice/PracticeWorkspace";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = { title: "Practice | Lycium" };

export default function PracticePage() {
  return <StandaloneStudioShell><PracticeWorkspace standaloneHref="/tools/practice" /></StandaloneStudioShell>;
}
