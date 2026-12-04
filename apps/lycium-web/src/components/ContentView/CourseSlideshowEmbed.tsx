"use client";

import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import type { ContentBlock } from "./contentViewTypes";

export default function CourseSlideshowEmbed({ block, interactiveApplications = true }: { block: ContentBlock; interactiveApplications?: boolean }) {
  return <NativeApplicationEmbed
    applicationId="slideshow"
    title={typeof block.presentationDocument === "object" && block.presentationDocument && "title" in block.presentationDocument ? `Lecture: ${String((block.presentationDocument as { title?: unknown }).title).slice(0, 180)}` : "Course lecture presentation"}
    config={{ presentationDocument: block.presentationDocument, presentationRef: block.presentationRef, presentationVersion: block.presentationVersion, slideIndices: block.slideIndices, utilityInitialInput: block.utilityInitialInput }}
    permissions={{ allowInteraction: interactiveApplications, allowAssistance: interactiveApplications }}
  />;
}
