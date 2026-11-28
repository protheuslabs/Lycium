import AtomStudio from "../../../../components/Atom/AtomStudio";
import { createAtomicDocument } from "../../../../components/Atom/atomicModel";

export default function AtomEmbedTestPage(){return <main style={{display:"grid",gridTemplateColumns:"1fr 1fr",minHeight:"100dvh"}}><AtomStudio mode="embedded" initialDocument={createAtomicDocument(6,6,6)} assistance="independent"/><AtomStudio mode="assessment" initialDocument={createAtomicDocument(8,8,8)}/></main>}
