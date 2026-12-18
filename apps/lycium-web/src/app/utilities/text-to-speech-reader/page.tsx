import { withToolRobots } from "../../../toolReleaseMetadata";
import StandaloneToolBoundary from "../../../components/Tools/StandaloneToolBoundary";
import type { Metadata } from "next";
import SpeechStudioWorkspace from "../../../components/Tools/SpeechStudioWorkspace";

export const metadata: Metadata = withToolRobots("text-to-speech-reader", {
  title: "Text-to-Speech Studio | Lycium",
  description: "Create and export private, on-device neural narration. This legacy address opens the Speech Studio.",
});

// Preserve the established public URL and local preferences while the canonical
// Studio route changes. This is a real page for static export compatibility.
export default function LegacyTextToSpeechRoute() { return <StandaloneToolBoundary toolId="text-to-speech-reader"><SpeechStudioWorkspace/></StandaloneToolBoundary>; }
