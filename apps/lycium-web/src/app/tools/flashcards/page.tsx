import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import FlashcardsApp from "../../../components/Flashcards/FlashcardsApp";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("flashcards", {
  title: "Flashcards | Lycium",
  description: "Create and study flashcard decks for courses, labs, and independent learning.",
  alternates: { canonical: "/tools/flashcards" },
});

export default function FlashcardsPage() {
  return <StandaloneStudioShell toolId="flashcards"><FlashcardsApp /></StandaloneStudioShell>;
}
