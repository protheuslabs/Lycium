"use client";

import { useState, type CSSProperties } from "react";
import { BookOpen, Brain, Calendar, ClipboardCheck, Ellipsis, Grid2X2, Layers, Library, List, Palette, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import ToolFrame from "../Tools/ToolFrame";
import ToolWorkspaceHeader from "../Tools/ToolWorkspaceHeader";
import { createId, DECK_COLORS, MAX_CARDS, recordReview, removeDeck, replaceDeck, resetScheduledReview, starterDeck, toggleStar, type FlashcardDeck } from "./flashcardDomain";
import { useFlashcardStore } from "./useFlashcardStore";
import { cardsFromText, deckFromPreview, downloadText, exportDeckCsv, exportDeckJson, type ImportPreview } from "./flashcardImport";
import FlashcardStudy from "./FlashcardStudy";
import FlashcardMatch from "./FlashcardMatch";
import FlashcardEditor from "./FlashcardEditor";
import FlashcardDeckPicker from "./FlashcardDeckPicker";
import FlashcardImportDialog from "./FlashcardImportDialog";
import FlashcardBackupActions from "./FlashcardBackupActions";
import SandboxFileActions from "../Sandbox/SandboxFileActions";
import { reviewAvailability } from "./spacedReview";
import "./flashcards.css";

const SpacedReviewPanel = dynamic(() => import("./SpacedReviewPanel"), { loading: () => <p role="status">Opening daily review…</p> });

export default function FlashcardsApp() {
  const { snapshot, commit } = useFlashcardStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"study" | "learn" | "test" | "match" | "review" | "cards">("study");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importing, setImporting] = useState(false), [focused, setFocused] = useState(false);
  const [query, setQuery] = useState("");
  const [deckLayout, setDeckLayout] = useState<"list" | "grid">("list");
  const [message, setMessage] = useState("");
  const store = snapshot?.store;
  const activeId = selectedId ?? store?.decks[0]?.id;
  const deck = store?.decks.find((item) => item.id === activeId) ?? null;
  function selectDeck(id: string, view: "study" | "learn" | "test" | "match" | "review" | "cards" = "study") {
    setSelectedId(id); setMode(view); setFocused(false); setMessage(""); setSidebarOpen(false);
  }
  function createDeck() {
    if (!store) return;
    if (store.decks.length >= 100) { setMessage("Your library has reached its 100-deck limit. Export a deck before removing it."); return; }
    const now = new Date().toISOString();
    const next: FlashcardDeck = { id: createId("deck"), title: "New deck", description: "", color: DECK_COLORS[store.decks.length % DECK_COLORS.length].value, cards: [], createdAt: now, updatedAt: now };
    commit({ ...store, decks: [...store.decks, next] }); selectDeck(next.id, "cards");
  }
  function updateDeck(next: FlashcardDeck) {
    if (store) commit(replaceDeck(store, { ...next, updatedAt: new Date().toISOString() }));
  }
  function deleteSelectedDeck() {
    if (!deck || !store || !window.confirm("Delete “" + (deck.title || "Untitled deck") + "” and its review history? This cannot be undone. Export a backup first if needed.")) return;
    const next = removeDeck(store, deck.id);
    commit(next); setSelectedId(next.decks[0]?.id ?? null); setMode("study"); setFocused(false); setMessage("Deck deleted.");
  }
  function addStarter() {
    if (!store || store.decks.length >= 100) return;
    const next = deckFromPreview({ title: starterDeck.title, description: starterDeck.description, cards: starterDeck.cards, color: DECK_COLORS[0].value, duplicates: 0 });
    commit({ ...store, decks: [...store.decks, next] }); selectDeck(next.id);
  }
  function importCards(preview: ImportPreview, append: boolean) {
    if (!store) return;
    if (append && deck) {
      if (deck.cards.length + preview.cards.length > MAX_CARDS) { setMessage("Import would exceed 5,000 cards. Choose a new deck or import fewer cards."); return; }
      updateDeck({ ...deck, cards: [...deck.cards, ...cardsFromText(preview.cards)] }); setMode("cards");
    } else {
      if (store.decks.length >= 100) { setMessage("The library limit is 100 decks. Export and remove a deck before importing another."); return; }
      const next = deckFromPreview(preview);
      commit({ ...store, decks: [...store.decks, next] }); selectDeck(next.id, "cards");
    }
    setImporting(false); setMessage(preview.cards.length + " cards imported. Existing decks and review history were preserved.");
  }
  function exportSelected(format: "json" | "csv") {
    if (!deck) return;
    const name = (deck.title || "flashcard-deck").replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 80);
    downloadText(format === "json" ? exportDeckJson(deck) : exportDeckCsv(deck), name + "." + format, format === "json" ? "application/json" : "text/csv;charset=utf-8");
  }

  return (
    <div className={"flashcards-app" + (focused ? " fc-focused" : "")} style={{ "--fc-deck-color": deck?.color ?? DECK_COLORS[0].value } as CSSProperties} onClick={(event) => { for (const menu of event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]")) { if (!menu.contains(event.target as Node)) menu.open = false; } }} onKeyDown={(event) => { if (event.key === "Escape" && !importing) { setFocused(false); for (const menu of event.currentTarget.querySelectorAll<HTMLDetailsElement>("details[open]")) menu.open = false; } }}>
      <a className="skip-link" href="#fc-main">Skip to flashcards</a>
      <ToolWorkspaceHeader
        title="Flashcards"
        icon={<Layers size={18} aria-hidden="true" />}
        standaloneHref="/tools/flashcards"
        className="flashcards-header"
        help={{
          summary: "Create decks, study with flashcards, play Match, or use FSRS spaced repetition.",
          howToUse: [
            "Flip cards by clicking or pressing Space.",
            "Use ArrowLeft / ArrowRight to move between cards.",
            "Switch between Flashcards, Learn, Test, Match, and Review modes.",
          ],
          privacy: "Your decks and FSRS review history are saved locally in your browser.",
        }}
        actions={<div className="fc-header-actions">
          <SandboxFileActions importOptions={store?[{label:"Import cards or notes",onSelect:()=>setImporting(true)}]:[]} importExtras={store?<FlashcardBackupActions variant="restore" store={store} announce={setMessage} onRestore={(restored)=>{commit(restored);setSelectedId(restored.decks[0]?.id??null);setMode("study");setFocused(false)}}/>:null} exportOptions={deck?[{label:"Export deck JSON",onSelect:()=>exportSelected("json")},...(deck.cards.length?[{label:"Export cards CSV",onSelect:()=>exportSelected("csv")}]:[])]:[]} exportExtras={store?<FlashcardBackupActions variant="backup" store={store} announce={setMessage} onRestore={(restored)=>{commit(restored);setSelectedId(restored.decks[0]?.id??null);setMode("study");setFocused(false)}}/>:null}/>
        </div>}
      />

      {snapshot?.error && <div className="fc-storage-warning" role="alert"><span>{snapshot.error}</span>{snapshot.raw && <button className="fc-text-button" onClick={() => downloadText(snapshot.raw ?? "", "lycium-flashcards-original-backup.json")}>Download original data</button>}</div>}
      <ToolFrame fill className="fc-workspace-frame">
        {!store ? <main id="fc-main" className="fc-loading" aria-busy="true"><Library size={24} /><p>Opening your decks…</p></main> : <>
          <div className={`flashcards-layout ${sidebarOpen ? "has-sidebar" : "sidebar-collapsed"}`}>
            {sidebarOpen && <aside className="flashcards-sidebar" id="fc-sidebar" aria-label="Flashcard decks">
              <div className="fc-sidebar-top"><h2>My decks <span>{store.decks.length}</span></h2><div className="fc-sidebar-actions"><div className="fc-deck-view-switch" role="group" aria-label="Deck layout"><button className="fc-icon" aria-label="List view" aria-pressed={deckLayout === "list"} onClick={() => setDeckLayout("list")}><List size={16}/></button><button className="fc-icon" aria-label="Grid view" aria-pressed={deckLayout === "grid"} onClick={() => setDeckLayout("grid")}><Grid2X2 size={16}/></button></div><button className="fc-icon" onClick={createDeck} aria-label="Create deck"><Plus size={18} /></button></div></div>
              {store.decks.length > 3 && <label className="fc-search"><Search size={15} /><input type="search" aria-label="Find a deck" placeholder="Find a deck" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
              <div className={"fc-deck-list" + (deckLayout === "grid" ? " is-grid" : "")}>{store.decks.filter((item) => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map((item) => {
                const dueCount = reviewAvailability(item, store.schedules ?? {}, new Date()).due.length;
                const title = item.title || "Untitled deck";
                return <div key={item.id} className={"fc-deck-entry" + (item.id === activeId ? " is-selected" : "")}>
                <button className="fc-deck-item" aria-current={item.id === activeId ? "true" : undefined} onClick={() => selectDeck(item.id)}>
                  <span className="fc-deck-marker" style={{ backgroundColor: item.color ?? DECK_COLORS[0].value }} /><span><strong>{title}</strong><small>{item.cards.length} {item.cards.length === 1 ? "card" : "cards"}</small><small className={dueCount ? "fc-deck-due is-due" : "fc-deck-due"}>{dueCount} due</small></span>
                </button>
                <button className="fc-icon fc-deck-study" aria-label={`Study ${title}`} title={`Study ${title}`} onClick={() => selectDeck(item.id, "study")}><BookOpen size={15}/><span>Study</span></button>
                <button className="fc-icon fc-deck-edit" aria-label={item.id === activeId && mode === "cards" ? "Study deck" : `Edit ${title}`} title={item.id === activeId && mode === "cards" ? "Study deck" : "Edit deck"} onClick={() => selectDeck(item.id, item.id === activeId && mode === "cards" ? "study" : "cards")}>{item.id === activeId && mode === "cards" ? <BookOpen size={15} /> : <Pencil size={15} />}</button>
              </div>})}</div>
              {!store.decks.length && <p className="fc-sidebar-empty">Your decks will appear here. Start with your own notes or a sample.</p>}
              <div className="fc-sidebar-bottom"><button className="fc-text-button" onClick={() => setImporting(true)}><Upload size={15} /> Import a deck</button><p><span className="fc-save-dot" />{snapshot.writable ? "Saved on this browser" : "Changes kept in memory"}</p><small>Export a backup to take your decks with you.</small></div>
            </aside>}

            <main id="fc-main" tabIndex={-1} className="flashcards-main">
              {!deck ? <section className="fc-welcome"><span className="fc-welcome-icon"><BookOpen size={30} /></span><p className="fc-eyebrow">Make room for what matters</p><h2>Learn it. Recall it. Keep it.</h2><p>A focused place for your questions, definitions, and discoveries. Create a deck or bring in the notes you already have.</p><div className="fc-centered-actions"><button className="fc-button fc-primary" onClick={createDeck}><Plus size={17} /> Create a deck</button><button className="fc-button" onClick={() => setImporting(true)}><Upload size={16} /> Import notes</button></div><button className="fc-text-button" onClick={addStarter}>Try a chemistry sample →</button></section> : <>
                <FlashcardDeckPicker decks={store.decks} schedules={store.schedules ?? {}} layout={deckLayout} onLayoutChange={setDeckLayout} selectedId={deck.id} onSelect={selectDeck} onCreate={createDeck} />
                {mode === "cards" && <div className="fc-deck-heading">
                  {mode !== "cards" ? <div className="fc-deck-summary"><h2>{deck.title || "Untitled deck"}</h2>{deck.description && <p>{deck.description}</p>}</div> :
                    <div className="fc-deck-title-fields"><label className="sr-only" htmlFor="fc-deck-title">Deck title</label><input id="fc-deck-title" className="fc-title-input" value={deck.title} placeholder="Untitled deck" maxLength={200} onChange={(event) => updateDeck({ ...deck, title: event.target.value })} onBlur={() => { if (!deck.title.trim()) updateDeck({ ...deck, title: "Untitled deck" }); }} /><label className="sr-only" htmlFor="fc-deck-description">Deck description</label><input id="fc-deck-description" className="fc-description-input" value={deck.description} maxLength={2000} placeholder="Add a description to your deck" onChange={(event) => updateDeck({ ...deck, description: event.target.value })} /></div>}
                  {mode === "cards" && <div className="fc-inline-actions">
                    <details className="fc-color-menu"><summary aria-label="Deck color" title="Deck color"><Palette size={18} /></summary><div className="fc-popover"><h3>Deck color</h3><div className="fc-color-options">{DECK_COLORS.map((color) => <button key={color.value} aria-label={color.name + " deck color"} aria-pressed={(deck.color ?? DECK_COLORS[0].value) === color.value} style={{ background: color.value }} onClick={() => updateDeck({ ...deck, color: color.value })} />)}</div></div></details>
                    <details className="fc-deck-menu"><summary aria-label="Deck actions" title="Deck actions"><Ellipsis size={19} /></summary><div className="fc-popover"><button className="fc-danger-text" onClick={deleteSelectedDeck}><Trash2 size={16} /> Delete deck</button></div></details>
                  </div>}
                </div>}
                <div className="fc-subheader-bar">
                  <button type="button" className="fc-text-button" onClick={() => setSidebarOpen(v => !v)} aria-expanded={sidebarOpen}>
                    <Library size={15} /> My decks ({store.decks.length})
                  </button>
                  <button type="button" className="fc-text-button" onClick={() => { setMode(mode === "cards" ? "study" : "cards"); setFocused(false); }}>
                    <Pencil size={15} /> {mode === "cards" ? "Back to study" : "Edit deck"}
                  </button>
                </div>
                {mode !== "cards" && (
                  <div className="fc-active-deck-hero">
                    <h2>{deck.title || "Untitled deck"}</h2>
                    <p>{deck.cards.length} {deck.cards.length === 1 ? "card" : "cards"} · Personal deck</p>
                  </div>
                )}
                <nav className="fc-mode-tiles" aria-label="Study mode">
                  <button type="button" aria-current={mode === "study" ? "page" : undefined} onClick={() => setMode("study")}><BookOpen size={17} /><span>Flashcards</span></button>
                  <button type="button" aria-current={mode === "learn" ? "page" : undefined} onClick={() => setMode("learn")}><Brain size={17} /><span>Learn</span></button>
                  <button type="button" aria-current={mode === "test" ? "page" : undefined} onClick={() => setMode("test")}><ClipboardCheck size={17} /><span>Test</span></button>
                  <button type="button" aria-current={mode === "match" ? "page" : undefined} onClick={() => setMode("match")}><Grid2X2 size={17} /><span>Match</span></button>
                  <button type="button" aria-current={mode === "review" ? "page" : undefined} onClick={() => setMode("review")}><Calendar size={17} /><span>Review</span></button>
                </nav>
                {(mode === "study" || mode === "learn" || mode === "test") ? <FlashcardStudy key={`${deck.id}-${mode}`} deck={deck} history={store.history} onGrade={(cardId, grade) => commit(recordReview(store, deck.id, cardId, grade))} onStar={(cardId) => commit(toggleStar(store, deck.id, cardId))} onEdit={() => setMode("cards")} focused={focused} onFocus={() => setFocused(!focused)} /> :
                  mode === "match" ? <FlashcardMatch key={deck.id} deckId={deck.id} cards={deck.cards} /> :
                  mode === "review" ? <SpacedReviewPanel key={deck.id} deck={deck} store={store} commit={commit} onStar={(cardId) => commit((current) => toggleStar(current, deck.id, cardId))} onEdit={() => setMode("cards")} /> : <FlashcardEditor key={deck.id} deck={deck} reviews={store.history[deck.id] ?? {}} scheduledCardIds={new Set(Object.keys(store.schedules?.[deck.id] ?? {}))} onUpdate={updateDeck} onResetSchedule={(cardId) => commit((current) => resetScheduledReview(current, deck.id, cardId))} onImport={() => setImporting(true)} onStar={(cardId) => commit(toggleStar(store, deck.id, cardId))} announce={setMessage} />}
              </>}
            </main>
          </div>
        </>}
      </ToolFrame>
      <div className="fc-status" role="status">{message}</div>
      {importing && <FlashcardImportDialog deck={deck} deckCount={store?.decks.length ?? 0} onClose={() => setImporting(false)} onImport={importCards} />}
    </div>
  );
}
