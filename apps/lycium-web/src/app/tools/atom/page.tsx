import type { Metadata } from "next";
import AtomStudio from "../../../components/Atom/AtomStudio";
import ToolFrame from "../../../components/Tools/ToolFrame";
import ToolWorkspaceHeader from "../../../components/Tools/ToolWorkspaceHeader";
import InstrumentReturnButton from "../../../components/Sandbox/InstrumentReturnButton";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";
import { getElement } from "../../../chemistry-core";
import { createAtomicDocument } from "../../../components/Atom/atomicModel";

export const metadata: Metadata = { title:"Atom Studio | Atomic Structure & Electron Configuration | Lycium",description:"Construct atoms, isotopes, ions, electron configurations, and orbital box diagrams in an interactive scientific workspace." };

export default async function AtomStudioPage({searchParams}:{searchParams:Promise<{element?:string}>}){const {element:symbol}=await searchParams,element=symbol?getElement(symbol):null,initialDocument=element?createAtomicDocument(element.atomicNumber,Math.max(0,Math.round(element.atomicWeight.value)-element.atomicNumber)):undefined;return <StandaloneStudioShell><div className="atom-workspace"><a className="skip-link" href="#main-content">Skip to atomic workspace</a><ToolWorkspaceHeader title="Atom Studio" standaloneHref="/tools/atom"/><InstrumentReturnButton tool="atom"/><main id="main-content" tabIndex={-1} className="atom-workspace-main"><ToolFrame fill className="atom-tool-frame"><AtomStudio initialDocument={initialDocument}/></ToolFrame></main></div></StandaloneStudioShell>}
