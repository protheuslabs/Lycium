"use client";

import ToolWorkspaceHeader from "./ToolWorkspaceHeader";
import StandaloneStudioShell from "./StandaloneStudioShell";
import { TextToSpeechReaderUtility } from "../Utilities/TextToSpeechReader";
import "./speechStudioWorkspace.css";

export default function SpeechStudioWorkspace() {
  return <StandaloneStudioShell><div className="speech-studio-workspace">
    <a className="skip-link" href="#speech-studio-main">Skip to Speech Studio</a>
    <ToolWorkspaceHeader title="Speech Studio" standaloneHref="/tools/speech" description={<p className="speech-studio-header-description">Create and review long-form neural narration on your device.</p>} />
    <main id="speech-studio-main" tabIndex={-1}><TextToSpeechReaderUtility/></main>
  </div></StandaloneStudioShell>;
}
