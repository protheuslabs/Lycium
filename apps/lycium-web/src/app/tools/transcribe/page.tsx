import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import TranscriptionStudioWorkspace from "../../../components/Tools/TranscriptionStudioWorkspace";

export const metadata: Metadata = withToolRobots("transcription-studio", {
  title: "Transcription Studio | Lycium",
  description: "Transcribe lecture audio and voice notes locally in your browser.",
});

export default function TranscriptionStudioPage() {
  return <TranscriptionStudioWorkspace />;
}
