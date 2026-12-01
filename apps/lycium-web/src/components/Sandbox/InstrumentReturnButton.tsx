"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { clearInstrumentReturnUrl, getInstrumentReturnUrl, type InstrumentWorkspaceTool } from "./instrumentWorkspace";
import "./instrumentReturn.css";

export default function InstrumentReturnButton({ tool }: { tool: InstrumentWorkspaceTool }) {
  const [returnTo, setReturnTo] = useState<string | null>(null);
  useEffect(() => { setReturnTo(getInstrumentReturnUrl(tool)); }, [tool]);
  if (!returnTo) return null;
  return <a className="instrument-return-button" href={returnTo} onClick={event => { event.preventDefault(); clearInstrumentReturnUrl(tool); window.setTimeout(() => window.location.assign(returnTo), 350); }}><ArrowLeft size={16}/> Return to presentation</a>;
}
