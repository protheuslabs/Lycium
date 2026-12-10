"use client";

import { useRef, useState } from "react";
import { Download, Square, Video } from "lucide-react";
import "./studentUtilities.css";

export function ScreenRecorderUtility() {
  const [recording, setRecording] = useState(false);
  const [includeMic, setIncludeMic] = useState(true);
  const [videoUrl, setVideoUrl] = useState("");
  const [status, setStatus] = useState("Record screen, window, or browser tab locally in WebM format.");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const startRecording = async () => {
    try {
      setStatus("Requesting screen capture permission…");
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      let combinedStream = displayStream;

      if (includeMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          combinedStream = new MediaStream([...displayStream.getTracks(), ...micStream.getAudioTracks()]);
        } catch {
          /* Continue without mic if denied */
        }
      }

      chunksRef.current = [];
      const recorder = new MediaRecorder(combinedStream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        setVideoUrl(URL.createObjectURL(blob));
        combinedStream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setStatus("Recording ready for preview and download.");
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setStatus("Recording in progress…");
    } catch {
      setStatus("Screen capture was cancelled or is unavailable in this browser.");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        {!recording ? (
          <button type="button" className="utility-primary-button" onClick={() => void startRecording()}>
            <Video size={15} /> Start Recording
          </button>
        ) : (
          <button type="button" className="utility-primary-button" onClick={stopRecording}>
            <Square size={14} /> Stop Recording
          </button>
        )}
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.85rem", cursor: "pointer" }}>
          <input type="checkbox" checked={includeMic} disabled={recording} onChange={(e) => setIncludeMic(e.target.checked)} />
          Include microphone
        </label>
      </div>

      {videoUrl && (
        <div style={{ display: "grid", gap: "0.65rem" }}>
          <video src={videoUrl} controls style={{ width: "100%", borderRadius: 8, background: "#000" }} />
          <a href={videoUrl} download="lycium-recording.webm" className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
            <Download size={14} /> Download WebM
          </a>
        </div>
      )}

      <small role="status">{status}</small>
    </div>
  );
}
