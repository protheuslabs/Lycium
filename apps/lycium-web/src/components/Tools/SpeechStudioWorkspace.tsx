"use client";

import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { TextToSpeechReaderUtility } from "../Utilities/TextToSpeechReader";
import "./speechStudioWorkspace.css";
import "./speechStudioFlagship.css";

export default function SpeechStudioWorkspace() {
  return <div className="speech-studio-workspace">
    <a className="skip-link" href="#speech-studio-main">Skip to Speech Studio</a>
    <header className="speech-studio-workspace-header">
      <Link href="/tools" aria-label="Back to Lycium tools"><ArrowLeft size={17} /><span>Tools</span></Link>
      <h1>Speech Studio</h1>
      <Link href="/tools/speech?standalone=1" aria-label="Open Speech Studio in a new tab"><ExternalLink size={16} /></Link>
    </header>
    <main id="speech-studio-main" tabIndex={-1}><TextToSpeechReaderUtility/></main>
  </div>;
}
