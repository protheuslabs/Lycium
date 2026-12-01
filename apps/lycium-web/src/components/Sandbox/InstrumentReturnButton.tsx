"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { clearInstrumentReturnUrl, flushInstrumentDocument, getInstrumentReturnUrl, type InstrumentWorkspaceTool } from "./instrumentWorkspace";
import "./instrumentReturn.css";

export default function InstrumentReturnButton({ tool }: { tool: InstrumentWorkspaceTool }) {
  const [returnTo, setReturnTo] = useState<string | null>(null), [error, setError] = useState("");
  useEffect(() => { setReturnTo(getInstrumentReturnUrl(tool)); }, [tool]);
  if (!returnTo) return null;
  return <div className="instrument-return-wrap"><a className="instrument-return-button" href={returnTo} onClick={event => { event.preventDefault(); setError(""); if (!flushInstrumentDocument(tool)) { setError("Could not save this illustration. Please try again."); return; } clearInstrumentReturnUrl(tool); window.location.assign(returnTo); }}><ArrowLeft size={16}/> Return to presentation</a>{error && <span role="alert">{error}</span>}</div>;
}
