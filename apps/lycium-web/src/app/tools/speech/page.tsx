import type { Metadata } from "next";
import SpeechStudioWorkspace from "../../../components/Tools/SpeechStudioWorkspace";

export const metadata: Metadata = {
  title: "Speech Studio | Lycium",
  description: "Create, preview, and export long-form neural narration locally with Speech Studio.",
};

export default function SpeechStudioPage() { return <SpeechStudioWorkspace/>; }
