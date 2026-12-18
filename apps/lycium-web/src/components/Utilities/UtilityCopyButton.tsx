"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function UtilityCopyButton({ text, label }: { text: string; label: string }) {
  const [feedback, setFeedback] = useState<{ text: string; status: "copied" | "error" } | null>(null);
  const status = feedback?.text === text ? feedback.status : "idle";
  return <span className="utility-copy-action">
    <button type="button" className="utility-chip" disabled={!text} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setFeedback({ text, status: "copied" }); }
      catch { setFeedback({ text, status: "error" }); }
    }}>{status === "copied" ? <Check size={13}/> : <Copy size={13}/>} {status === "copied" ? "Copied" : label}</button>
    {status === "error" && <small role="status">Clipboard unavailable.</small>}
  </span>;
}
