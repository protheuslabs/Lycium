import type { Metadata } from "next";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import Slideshow from "../../../components/Slideshow/Slideshow";

export const metadata: Metadata = { title: "Slideshow | Lycium", description: "Create scientific presentations with editable slides and native Lycium instrument illustrations." };
export default function SlideshowPage() { return <div className="slideshow-page"><a className="skip-link" href="#slideshow-editor">Skip to Slideshow editor</a><ToolWorkspaceHeader title="Slideshow"/><main id="slideshow-editor"><Slideshow/></main></div>; }
