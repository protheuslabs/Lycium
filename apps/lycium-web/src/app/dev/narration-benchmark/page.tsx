import { notFound } from "next/navigation";
import CourseSlideshowBlock from "../../../components/ContentView/CourseSlideshowBlock";
import NarrationBackendBench from "../../../components/ContentView/NarrationBackendBench";
import artifact from "../../../../public/educational-artifacts/chemistry-atomic-identity-isotopes-v2/1.json";

export default function NarrationBenchmarkPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main style={{ width: "min(100%, 1180px)", margin: "0 auto", padding: "24px" }}>
    <h1>Local Kokoro narration benchmark</h1>
    <p>Development-only playback fixture · 9 slides · approximately 5–6 minutes of authored narration.</p>
    <CourseSlideshowBlock presentationDocument={artifact.document} />
    <NarrationBackendBench />
  </main>;
}
