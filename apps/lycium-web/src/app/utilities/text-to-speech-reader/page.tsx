import type { Metadata } from "next";
import SpeechStudioWorkspace from "../../../components/Tools/SpeechStudioWorkspace";

export const metadata: Metadata = {
  title: "Text-to-Speech Studio | Lycium",
  description: "Create and export private, on-device neural narration. This legacy address opens the Speech Studio.",
};

// Preserve the established public URL and local preferences while the canonical
// Studio route changes. This is a real page for static export compatibility.
export default function LegacyTextToSpeechRoute() { return <SpeechStudioWorkspace/>; }
