import type { Metadata } from "next";
import { isApplicationIndexable } from "./releaseVisibility";

export function withToolRobots(id: string, metadata: Metadata): Metadata {
  return isApplicationIndexable(id) ? metadata : { ...metadata, robots: { index: false, follow: true } };
}
