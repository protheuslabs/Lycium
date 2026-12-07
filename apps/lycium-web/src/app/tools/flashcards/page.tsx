import type { Metadata } from "next";
import FlashcardsApp from "../../../components/Flashcards/FlashcardsApp";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = {
  title: "Flashcards | Lycium",
  description: "Create and study flashcard decks for courses, labs, and independent learning.",
  alternates: { canonical: "/tools/flashcards" },
};

export default function FlashcardsPage() {
  return <StandaloneStudioShell><FlashcardsApp /></StandaloneStudioShell>;
}
