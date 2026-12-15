"use client";

import { VectorStudioUtility } from "./VectorStudioUtility";

/** UI Designer reuses the Fabric canvas, project storage, selection, history, and export workflow. */
export function UiDesignerUtility() {
  return <VectorStudioUtility variant="ui"/>;
}
