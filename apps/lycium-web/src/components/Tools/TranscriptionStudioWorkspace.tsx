"use client";

import StandaloneStudioShell from "./StandaloneStudioShell";
import ToolWorkspaceHeader from "./ToolWorkspaceHeader";
import { TranscriptionStudio } from "./TranscriptionStudio";

export default function TranscriptionStudioWorkspace() {
  return (
    <StandaloneStudioShell toolId="transcription-studio">
      <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, overflow: "auto" }}>
        <ToolWorkspaceHeader
          title="Transcription Studio"
          standaloneHref="/tools/transcribe"
          description={<p style={{ margin: 0, fontSize: ".78rem", color: "var(--lycium-color-text-muted)" }}>Transcribe lectures and voice notes locally on your device.</p>}
        />
        <main id="transcription-studio-main" tabIndex={-1} style={{ flex: 1 }}>
          <TranscriptionStudio />
        </main>
      </div>
    </StandaloneStudioShell>
  );
}
