"use client";

import { useSearchParams } from "next/navigation";
import { getElement } from "../../../chemistry-core";
import AtomStudio from "../../../components/Atom/AtomStudio";
import { createAtomicDocument } from "../../../components/Atom/atomicModel";

export default function AtomStudioFromQuery() {
  const symbol = useSearchParams().get("element");
  const element = symbol ? getElement(symbol) : undefined;
  const initialDocument = element
    ? createAtomicDocument(element.atomicNumber, Math.max(0, Math.round(element.atomicWeight.value) - element.atomicNumber))
    : undefined;

  // AtomStudio uses initialDocument to seed its document history on mount.
  return <AtomStudio key={element?.symbol ?? "default"} initialDocument={initialDocument} />;
}
