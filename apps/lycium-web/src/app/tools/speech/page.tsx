import StandaloneToolBoundary from "../../../components/Tools/StandaloneToolBoundary";
import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import SpeechStudioWorkspace from "../../../components/Tools/SpeechStudioWorkspace";

export const metadata: Metadata = withToolRobots("text-to-speech-reader", {
  title: "Speech Studio | Lycium",
  description: "Create, preview, and export long-form neural narration locally with Speech Studio.",
});

export default function SpeechStudioPage() { return <StandaloneToolBoundary toolId="text-to-speech-reader"><SpeechStudioWorkspace/></StandaloneToolBoundary>; }
