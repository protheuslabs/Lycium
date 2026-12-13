"use client";

import { AudioStudioView } from "./AudioStudioView";
import { useAudioStudioController } from "./audioStudioController";
import "./audioStudio.css";

export function AudioStudioWorkspace() {
  const viewProps = useAudioStudioController();
  return <AudioStudioView {...viewProps} />;
}
