"use client";

import dynamic from "next/dynamic";

const AudioStudioWorkspace = dynamic(
  () => import("./AudioStudioWorkspace").then(module => module.AudioStudioWorkspace),
  { ssr: false, loading: () => <div className="audio-studio-loading" role="status">Loading Audio Studio…</div> },
);

export default AudioStudioWorkspace;
