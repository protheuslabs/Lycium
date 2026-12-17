import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import Slideshow from "../../../components/Slideshow/Slideshow";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("slideshow", { title: "Slideshow | Lycium", description: "Create scientific presentations with editable slides and native Lycium instrument illustrations." });
export default function SlideshowPage() { return <StandaloneStudioShell toolId="slideshow"><div className="slideshow-page"><a className="skip-link" href="#slideshow-editor">Skip to Slideshow editor</a><main id="slideshow-editor" tabIndex={-1}><Slideshow/></main></div></StandaloneStudioShell>; }
