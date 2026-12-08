import { useRef, useState } from "react";
import { ChevronDown, Grid2X2, List, Plus, Search } from "lucide-react";
import { DECK_COLORS, type FlashcardDeck } from "./flashcardDomain";
import { reviewAvailability } from "./spacedReview";
import type { ReviewSchedule } from "./spacedReviewData";

type Props = { decks: FlashcardDeck[]; schedules: ReviewSchedule; layout: "list" | "grid"; onLayoutChange: (layout: "list" | "grid") => void; selectedId: string; onSelect: (id: string) => void; onCreate: () => void };

export default function FlashcardDeckPicker({ decks, schedules, layout, onLayoutChange, selectedId, onSelect, onCreate }: Props) {
  const picker = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState("");
  const selected = decks.find((deck) => deck.id === selectedId);
  function close() { if (picker.current) picker.current.open = false; }
  const matches = decks.filter((deck) => deck.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <details className="fc-mobile-deck-picker" ref={picker}>
    <summary aria-label="Choose deck"><strong>{selected?.title || "Untitled deck"}</strong><ChevronDown size={18} /></summary>
    <div className="fc-popover">
      <h3>My decks</h3>
      <div className="fc-deck-view-switch fc-mobile-deck-view-switch" role="group" aria-label="Deck layout"><button className="fc-icon" aria-label="List view" aria-pressed={layout === "list"} onClick={() => onLayoutChange("list")}><List size={16}/></button><button className="fc-icon" aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => onLayoutChange("grid")}><Grid2X2 size={16}/></button></div>
      {decks.length > 3 && <label className="fc-search"><Search size={15} /><input type="search" aria-label="Find a deck on mobile" placeholder="Find a deck" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
      <div className={"fc-deck-list" + (layout === "grid" ? " is-grid" : "")}>{matches.map((deck) => { const due = reviewAvailability(deck, schedules, new Date()).due.length; return <button key={deck.id} className={"fc-deck-item" + (deck.id === selectedId ? " is-selected" : "")} aria-current={deck.id === selectedId ? "true" : undefined} onClick={() => { close(); onSelect(deck.id); }}><span className="fc-deck-marker" style={{ backgroundColor: deck.color ?? DECK_COLORS[0].value }} /><span><strong>{deck.title || "Untitled deck"}</strong><small>{deck.cards.length} {deck.cards.length === 1 ? "card" : "cards"}</small><small className={due ? "fc-deck-due is-due" : "fc-deck-due"}>{due} due</small></span></button>; })}</div>
      {!matches.length && <p>No decks match your search.</p>}
      <button onClick={() => { close(); onCreate(); }}><Plus size={16} /> Create a deck</button>
    </div>
  </details>;
}
