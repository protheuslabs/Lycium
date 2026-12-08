"use client";

import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import type { ContentBlock } from "./contentViewTypes";

export default function CourseSlideshowEmbed({ block, interactiveApplications = true }: { block: ContentBlock; interactiveApplications?: boolean }) {
  const presentationTitle = typeof block.presentationDocument === "object" && block.presentationDocument && "title" in block.presentationDocument
    ? String((block.presentationDocument as { title?: unknown }).title)
    : typeof block.title === "string" ? block.title : "";
  return <NativeApplicationEmbed
    applicationId="slideshow"
    responsivePresentation
    showControls={false}
    height={640}
    title={presentationTitle ? `Lecture: ${presentationTitle.slice(0, 180)}` : "Course lecture presentation"}
    config={{ presentationDocument: block.presentationDocument, presentationRef: block.presentationRef, presentationVersion: block.presentationVersion, slideIndices: block.slideIndices, utilityInitialInput: block.utilityInitialInput, applicationLayout: "responsive" }}
    permissions={{ allowInteraction: interactiveApplications, allowAssistance: interactiveApplications }}
  />;
}
