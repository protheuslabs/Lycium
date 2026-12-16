"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Square, Trash2, Video } from "lucide-react";
import "./studentUtilities.css";
import "./screenRecorderRefinements.css";

export function ScreenRecorderUtility() {
  const [recording, setRecording] = useState(false);
  const [includeMic, setIncludeMic] = useState(true);
  const [videoUrl, setVideoUrl] = useState("");
  const [status, setStatus] = useState("Record screen, window, or browser tab locally in WebM format.");
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoUrlRef = useRef("");
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    if (recordingStartedAt === null) return;
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((performance.now() - recordingStartedAt) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [recordingStartedAt]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
  }, []);

  const startRecording = async () => {
    let displayStream: MediaStream | null = null;
    try {
      setStatus("Requesting screen capture permission…");
      displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      let combinedStream = displayStream;
      let microphoneWarning = "";

      if (includeMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          combinedStream = new MediaStream([...displayStream.getTracks(), ...micStream.getAudioTracks()]);
        } catch {
          microphoneWarning = "Microphone permission was denied; recording continues without microphone audio.";
        }
      }

      streamRef.current = combinedStream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(combinedStream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
        const nextUrl = blob.size ? URL.createObjectURL(blob) : "";
        videoUrlRef.current = nextUrl;
        setVideoUrl(nextUrl);
        combinedStream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
        setRecordingStartedAt(null);
        setStatus(blob.size ? `Recording ready for preview and download.${microphoneWarning ? ` ${microphoneWarning}` : ""}` : "No recording data was produced. Try recording again.");
      };
      recorderRef.current = recorder;
      displayStream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (recorder.state !== "inactive") recorder.stop();
      }, { once: true });
      recorder.start();
      setRecording(true);
      setRecordingStartedAt(performance.now());
      setElapsedSeconds(0);
      setStatus(microphoneWarning || "Recording in progress…");
    } catch {
      displayStream?.getTracks().forEach(track => track.stop());
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setStatus("Screen capture was cancelled or is unavailable in this browser.");
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };

  const clearRecording = () => {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    videoUrlRef.current = "";
    setVideoUrl("");
    setStatus("Local recording cleared.");
  };

  const formattedDuration = [Math.floor(elapsedSeconds / 3600), Math.floor((elapsedSeconds % 3600) / 60), elapsedSeconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");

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

      {recording && <div className="screen-recorder-live-status" role="status"><span className="screen-recorder-live-dot" /> Recording <time>{formattedDuration}</time></div>}

      {videoUrl && (
        <div className="screen-recorder-preview">
          <video src={videoUrl} controls />
          <div className="utility-row-actions">
            <a href={videoUrl} download="lycium-recording.webm" className="utility-chem-action screen-recorder-download">
              <Download size={14} /> Download WebM
            </a>
            <button type="button" className="utility-chip" onClick={clearRecording}><Trash2 size={14} /> Clear recording</button>
          </div>
        </div>
      )}

      <small role="status">{status}</small>
    </div>
  );
}
