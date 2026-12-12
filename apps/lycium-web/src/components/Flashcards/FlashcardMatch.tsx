"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Trophy } from "lucide-react";
import type { Flashcard } from "./flashcardDomain";

type Tile = {
  uid: string;
  cardId: string;
  side: "front" | "back";
  text: string;
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export default function FlashcardMatch({ deckId, cards }: { deckId: string; cards: Flashcard[] }) {
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<Tile | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<string[]>([]);
  const [startTime, setStartTime] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);
  const [bestMs, setBestMs] = useState<number | null>(null);

  const roundCards = useMemo(() => shuffle(cards).slice(0, 6), [cards, round]);
  const tiles = useMemo<Tile[]>(
    () =>
      shuffle([
        ...roundCards.map((c) => ({ uid: `${c.id}-f`, cardId: c.id, side: "front" as const, text: c.front })),
        ...roundCards.map((c) => ({ uid: `${c.id}-b`, cardId: c.id, side: "back" as const, text: c.back })),
      ]),
    [roundCards],
  );

  const complete = roundCards.length > 0 && matchedIds.length === roundCards.length;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`lycium-flashcards-match-best:${deckId}`);
      if (saved) setBestMs(Number(saved));
    } catch {
      /* Optional */
    }
  }, [deckId]);

  useEffect(() => {
    if (complete || roundCards.length === 0) return;
    const id = window.setInterval(() => setElapsedMs(Date.now() - startTime), 100);
    return () => window.clearInterval(id);
  }, [complete, roundCards.length, startTime]);

  useEffect(() => {
    if (!complete) return;
    const finalMs = Date.now() - startTime;
    setElapsedMs(finalMs);
    if (bestMs === null || finalMs < bestMs) {
      setBestMs(finalMs);
      try {
        localStorage.setItem(`lycium-flashcards-match-best:${deckId}`, String(finalMs));
      } catch {
        /* Optional */
      }
    }
  }, [bestMs, complete, deckId, startTime]);

  const restart = () => {
    setRound((r) => r + 1);
    setSelected(null);
    setMatchedIds([]);
    setWrongPair([]);
    setStartTime(Date.now());
    setElapsedMs(0);
  };

  const handleSelect = (tile: Tile) => {
    if (matchedIds.includes(tile.cardId) || wrongPair.length > 0) return;
    if (!selected) {
      setSelected(tile);
      return;
    }
    if (selected.uid === tile.uid) {
      setSelected(null);
      return;
    }
    if (selected.cardId === tile.cardId && selected.side !== tile.side) {
      setMatchedIds((curr) => [...curr, tile.cardId]);
      setSelected(null);
    } else {
      setWrongPair([selected.uid, tile.uid]);
      setSelected(null);
      window.setTimeout(() => setWrongPair([]), 450);
    }
  };

  if (cards.length < 2) {
    return (
      <div className="fc-empty-mode">
        <p>Add at least 2 cards to play Match.</p>
      </div>
    );
  }

  return (
    <div className="fc-match-wrap">
      <div className="fc-match-bar">
        <span>
          <strong>{(elapsedMs / 1000).toFixed(1)}s</strong>
          {bestMs !== null && <small style={{ marginLeft: 10, opacity: 0.75 }}>Best: {(bestMs / 1000).toFixed(1)}s</small>}
        </span>
        <button type="button" className="fc-text-button" onClick={restart}>
          <RotateCcw size={14} /> New round
        </button>
      </div>

      {complete ? (
        <div className="fc-match-complete">
          <Trophy size={28} />
          <h3>Matched {roundCards.length} pairs in {(elapsedMs / 1000).toFixed(1)}s!</h3>
          <button type="button" className="fc-primary-button" onClick={restart}>
            Play again
          </button>
        </div>
      ) : (
        <div className="fc-match-grid">
          {tiles.map((tile) => {
            const isMatched = matchedIds.includes(tile.cardId);
            const isSelected = selected?.uid === tile.uid;
            const isWrong = wrongPair.includes(tile.uid);
            return (
              <button
                key={tile.uid}
                type="button"
                disabled={isMatched}
                className={`fc-match-tile ${isSelected ? "is-selected" : ""} ${isMatched ? "is-matched" : ""} ${isWrong ? "is-wrong" : ""}`}
                onClick={() => handleSelect(tile)}
              >
                {tile.text}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
