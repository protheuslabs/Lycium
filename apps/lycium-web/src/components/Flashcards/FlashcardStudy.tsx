import { useEffect, useReducer, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Check, CheckCheck, Eye, Keyboard, Maximize2, Minimize2, Pause, Play, RotateCcw, Settings2, Shuffle, Square, X } from "lucide-react";
import type { FlashcardDeck, FlashcardHistory } from "./flashcardDomain";
import { createStudySession, createStudySessionForCards, restartSession, sessionReducer, sessionSummary, studyShortcut, typedAnswerMatches, type Grade, type SessionFilter } from "./flashcardSession";
import StudyCard from "./StudyCard";
import { getFlashcardPronunciation } from "./flashcardPronunciation";
import type { SpeechVoice } from "../../runtime/speechService";

const SPEECH_SETTINGS_KEY = "lycium-flashcard-speech-v1";

type Props = { deck: FlashcardDeck; history: FlashcardHistory; onGrade: (cardId: string, grade: Grade) => void; onStar: (cardId: string) => void; onEdit: () => void; focused: boolean; onFocus: () => void };

export default function FlashcardStudy({ deck, history, onGrade, onStar, onEdit, focused, onFocus }: Props) {
  const [session, dispatch] = useReducer(sessionReducer, null, () => createStudySession(deck, history));
  const [filter, setFilter] = useState<SessionFilter>("all");
  const [shuffled, setShuffled] = useState(false), [reversed, setReversed] = useState(false);
  const [tinted, setTinted] = useState(false), [playing, setPlaying] = useState(false);
  const [interval, setIntervalSeconds] = useState(4), [autoAudio, setAutoAudio] = useState(false);
  const [browserSpeechSupported] = useState(() => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
  const [audioSupported] = useState(() => typeof window !== "undefined" && (("speechSynthesis" in window && "SpeechSynthesisUtterance" in window) || typeof Audio !== "undefined"));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => typeof window !== "undefined" ? window.speechSynthesis?.getVoices() ?? [] : []);
  const [voiceURI, setVoiceURI] = useState(""), [rate, setRate] = useState(1);
  const [feedback, setFeedback] = useState(""), [speechStatus, setSpeechStatus] = useState("");
  const [neuralEnabled, setNeuralEnabled] = useState(false), [neuralVoice, setNeuralVoice] = useState("af_heart");
  const [neuralVoices, setNeuralVoices] = useState<readonly SpeechVoice[]>([]), [speechSettingsLoaded, setSpeechSettingsLoaded] = useState(false);
  const [learnMode, setLearnMode] = useState(false), [learnReviewRound, setLearnReviewRound] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState(""), [typedMatch, setTypedMatch] = useState<boolean | null>(null);
  const surface = useRef<HTMLElement>(null), completion = useRef<HTMLHeadingElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null), speechToken = useRef(0);
  const card = deck.cards.find((item) => item.id === session.cardIds[session.position]);
  const summary = sessionSummary(session);
  const missed = deck.cards.filter((item) => history[deck.id]?.[item.id]?.status === "review").length;
  const starred = deck.cards.filter((item) => history[deck.id]?.[item.id]?.starred).length;
  const sideText = card ? (session.flipped !== reversed ? card.back : card.front) : "";

  useEffect(() => {
    if (!browserSpeechSupported) return;
    const update = () => setVoices(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => { window.speechSynthesis.cancel(); window.speechSynthesis.removeEventListener("voiceschanged", update); };
  }, [browserSpeechSupported]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SPEECH_SETTINGS_KEY) || "null") as { neural?: unknown; voice?: unknown } | null;
      if (saved?.neural === true) setNeuralEnabled(true);
      if (typeof saved?.voice === "string") setNeuralVoice(saved.voice);
    } catch { /* Invalid preferences fall back to browser speech. */ }
    setSpeechSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (speechSettingsLoaded) localStorage.setItem(SPEECH_SETTINGS_KEY, JSON.stringify({ neural: neuralEnabled, voice: neuralVoice }));
  }, [speechSettingsLoaded, neuralEnabled, neuralVoice]);
  useEffect(() => {
    if (!neuralEnabled) return;
    let active = true;
    import("../../runtime/speechService").then(({ listSpeechModels, listSpeechVoices }) => {
      if (active) setNeuralVoices(listSpeechVoices(listSpeechModels()[0].id));
    }).catch(() => { if (active) setSpeechStatus("On-device voices could not be loaded. You can switch back to a device voice."); });
    return () => { active = false; };
  }, [neuralEnabled]);
  useEffect(() => { if (session.completed) completion.current?.focus(); }, [session.completed]);
  useEffect(() => {
    if (!playing || session.completed || !card || learnMode) return;
    const timer = window.setTimeout(() => dispatch(session.flipped ? (session.position === session.cardIds.length - 1 ? { type: "finish" } : { type: "move", delta: 1 }) : { type: "flip" }), interval * 1000);
    return () => window.clearTimeout(timer);
  }, [playing, session, interval, card, learnMode]);
  useEffect(() => {
    if (!playing || !autoAudio || !audioSupported || !sideText || session.completed || learnMode) return;
    if (neuralEnabled) void playNeural(sideText);
    else if (browserSpeechSupported) {
      const speech = new SpeechSynthesisUtterance(sideText);
      speech.rate = rate; speech.voice = voices.find((voice) => voice.voiceURI === voiceURI) ?? null;
      window.speechSynthesis.cancel(); window.speechSynthesis.speak(speech);
    }
    return () => { speechToken.current += 1; audioRef.current?.pause(); audioRef.current = null; window.speechSynthesis?.cancel(); };
  }, [playing, autoAudio, audioSupported, browserSpeechSupported, neuralEnabled, sideText, rate, voices, voiceURI, session.completed, learnMode]);
  useEffect(() => {
    const pause = () => { if (document.hidden) { setPlaying(false); stopReadAloud(); } };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, []);

  function stopReadAloud() {
    speechToken.current += 1;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.removeAttribute("src"); audioRef.current = null; }
    window.speechSynthesis?.cancel();
  }
  function stop() { setPlaying(false); stopReadAloud(); }
  function start(nextFilter = filter, nextShuffled = shuffled) {
    stop(); setFilter(nextFilter); setShuffled(nextShuffled); setFeedback(""); setTypedAnswer(""); setTypedMatch(null); setLearnReviewRound(false);
    dispatch({ type: "start", session: createStudySession(deck, history, nextFilter, nextShuffled) });
    surface.current?.focus({ preventScroll: true });
  }
  function flip() {
    if (learnMode && !session.flipped) { setFeedback("Type an answer before checking it to reveal the back."); return; }
    stop(); dispatch({ type: "flip" }); surface.current?.focus({ preventScroll: true });
  }
  function grade(value: Grade) {
    if (!card || !session.flipped || session.completed) return;
    stop(); onGrade(card.id, value);
    const next = sessionReducer(session, { type: "grade", grade: value });
    dispatch({ type: "grade", grade: value });
    const missedIds = next.cardIds.filter(id => next.grades[id] === "review");
    if (learnMode && next.completed && !learnReviewRound && missedIds.length) {
      setLearnReviewRound(true);
      dispatch({ type: "start", session: createStudySessionForCards(missedIds) });
      setFeedback(`${missedIds.length} missed ${missedIds.length === 1 ? "answer is" : "answers are"} coming back for another try.`);
    } else setFeedback(value === "known" ? "Marked known. Next card." : "Saved for review. Next card.");
    setTypedAnswer(""); setTypedMatch(null);
    surface.current?.focus({ preventScroll: true });
  }
  function restart(nextShuffled = shuffled) {
    stop(); setShuffled(nextShuffled); setFeedback(""); setTypedAnswer(""); setTypedMatch(null);
    dispatch({ type: "start", session: restartSession(session, nextShuffled) });
    surface.current?.focus({ preventScroll: true });
  }
  function toggleLearnMode() {
    const nextMode = !learnMode;
    stop(); setLearnMode(nextMode); setLearnReviewRound(false); setTypedAnswer(""); setTypedMatch(null); setFeedback("");
    dispatch({ type: "start", session: createStudySession(deck, history, filter, shuffled) });
  }
  function checkTypedAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!card || !typedAnswer.trim() || session.flipped) return;
    const expected = reversed ? card.front : card.back;
    setTypedMatch(typedAnswerMatches(typedAnswer, expected));
    setFeedback(""); stopReadAloud(); dispatch({ type: "flip" }); surface.current?.focus({ preventScroll: true });
  }
  function revealUnknownAnswer() {
    if (!card || session.flipped || !learnMode) return;
    setTypedAnswer("");
    setTypedMatch(false);
    setFeedback("");
    stopReadAloud();
    dispatch({ type: "flip" });
    surface.current?.focus({ preventScroll: true });
  }
  async function playNeural(text: string) {
    stopReadAloud();
    const token = ++speechToken.current;
    setSpeechStatus("Generating a local Kokoro pronunciation…");
    try {
      const url = await getFlashcardPronunciation(text, neuralVoice, rate);
      if (token !== speechToken.current) return;
      const player = new Audio(url);
      audioRef.current = player;
      player.onended = () => { if (token === speechToken.current) setSpeechStatus("Pronunciation finished."); };
      player.onerror = () => { if (token === speechToken.current) setSpeechStatus("Generated audio could not play. Try the device voice in Study options."); };
      await player.play();
      if (token === speechToken.current) setSpeechStatus("Playing the on-device Kokoro voice.");
    } catch (error) {
      if (token === speechToken.current) setSpeechStatus(`On-device pronunciation failed: ${error instanceof Error ? error.message : "unknown error"}. Switch to a device voice in Study options to continue.`);
    }
  }
  function speak(text = sideText) {
    if (!text || !audioSupported) return;
    if (neuralEnabled) { void playNeural(text); return; }
    if (!browserSpeechSupported) { setSpeechStatus("Device speech is unavailable. Enable the on-device Kokoro voice in Study options."); return; }
    stopReadAloud();
    const speech = new SpeechSynthesisUtterance(text);
    speech.rate = rate; speech.voice = voices.find((voice) => voice.voiceURI === voiceURI) ?? null;
    speech.onstart = () => setSpeechStatus("Playing the selected device voice.");
    speech.onend = () => setSpeechStatus("Pronunciation finished.");
    speech.onerror = () => setSpeechStatus("The device voice could not read this card.");
    window.speechSynthesis.speak(speech);
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isDefaultPrevented()) return;
    const target = event.target as HTMLElement;
    const cardControl = target.closest("[data-study-card]");
    if (cardControl && (event.key === " " || event.key === "Enter")) return; // Native button activation.
    const interactive = !!target.closest("input,textarea,select,button,a,summary,[role=dialog],[contenteditable=true]") && !cardControl;
    const action = studyShortcut(event.key, session.flipped, interactive);
    if (!action || !card || session.completed) return;
    event.preventDefault();
    if (action.type === "grade") grade(action.grade);
    else if (action.type === "flip" && learnMode && !session.flipped) setFeedback("Type an answer before checking it to reveal the back.");
    else { stop(); dispatch(action); if (action.type === "move") { setTypedAnswer(""); setTypedMatch(null); } }
  }

  return (
    <section className="fc-study" aria-label="Study flashcards" tabIndex={-1} ref={surface} onKeyDown={onKeyDown}>
      <div className="fc-study-toolbar">
        <label className="fc-filter-label"><span className="sr-only">Study cards</span><select aria-label="Study cards" aria-describedby="fc-selection-context" value={filter} onChange={(event) => start(event.target.value as SessionFilter)}><option value="all">All cards ({deck.cards.length})</option><option value="missed">{filter === "missed" ? "Needs review round (" + session.cardIds.length + ")" : "Needs review (" + missed + ")"}</option><option value="starred">{filter === "starred" ? "Starred round (" + session.cardIds.length + ")" : "Starred (" + starred + ")"}</option></select></label>
        <button className="fc-button fc-learn-toggle" aria-pressed={learnMode} aria-label={learnMode ? "Switch to flip-card mode" : "Switch to typed-answer Learn mode"} title={learnMode ? "Switch to flip-card mode" : "Practice by typing answers"} onClick={toggleLearnMode}><Keyboard size={16}/>{learnMode ? "Learn mode" : "Type answers"}</button>
        <div className="fc-study-title"><strong>{session.position + 1} / {session.cardIds.length}</strong><span>{deck.title || "Untitled deck"}</span></div>
        <div className="fc-inline-actions">
          <button className="fc-icon" onClick={() => restart()} aria-label="Restart session" title="Restart session"><RotateCcw size={18} /></button>
          <button className="fc-icon" onClick={onFocus} aria-label={focused ? "Exit focus mode" : "Focus mode"} title={focused ? "Exit focus mode" : "Focus mode"}>{focused ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          <details className="fc-settings"><summary aria-label="Study settings"><Settings2 size={18} /><span>Options</span></summary><div className="fc-popover">
            <h3>Study options</h3>
            <label><span>Start with back side</span><input type="checkbox" checked={reversed} onChange={(event) => { stop(); setReversed(event.target.checked); if (session.flipped) dispatch({ type: "flip" }); }} /></label>
            <label><span>Tint cards with deck color</span><input type="checkbox" checked={tinted} onChange={(event) => setTinted(event.target.checked)} /></label>
            <label><span>Seconds per side</span><select value={interval} onChange={(event) => setIntervalSeconds(Number(event.target.value))}>{[2, 4, 6, 8, 10].map((seconds) => <option key={seconds} value={seconds}>{seconds}s</option>)}</select></label>
            <p>Autoplay shows both sides and advances without grading.</p>
            <button className="fc-button" onClick={() => start(filter, shuffled)}>New round from current selection</button>
            <h3>Read aloud</h3>
            {audioSupported ? <>
              <label><span>Audio during autoplay</span><input type="checkbox" checked={autoAudio} disabled={learnMode || (!browserSpeechSupported && !neuralEnabled)} onChange={(event) => setAutoAudio(event.target.checked)} /></label>
              <label><span>Use on-device Kokoro voice</span><input type="checkbox" checked={neuralEnabled} onChange={(event) => { stopReadAloud(); setNeuralEnabled(event.target.checked); setSpeechStatus(""); }} /></label>
              {neuralEnabled ? <><label><span>Kokoro voice</span><select aria-label="Kokoro voice" value={neuralVoice} onChange={(event) => setNeuralVoice(event.target.value)}>{neuralVoices.map((voice) => <option key={voice.id} value={voice.id}>{voice.name} · {voice.accent} · {voice.gender}</option>)}</select></label><p>The speech model downloads only on first use and runs on this device. Generated card audio is cached temporarily in memory.</p></> : browserSpeechSupported ? <label><span>Voice / language</span><select aria-label="Voice and language" value={voiceURI} onChange={(event) => setVoiceURI(event.target.value)}><option value="">Browser default</option>{voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}</select></label> : <p>Enable Kokoro to use a local speech voice.</p>}
              <label><span>Reading speed</span><select value={rate} onChange={(event) => setRate(Number(event.target.value))}>{[0.75, 1, 1.25, 1.5].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}</select></label>
              <button className="fc-button" onClick={() => { stopReadAloud(); setSpeechStatus("Audio stopped."); }}><Square size={14} /> Stop audio</button>
              {speechStatus && <p className="fc-audio-status" role="status">{speechStatus}</p>}
            </> : <p>Read aloud is not supported in this browser.</p>}
          </div></details>
        </div>
      </div>

      <p id="fc-selection-context" className="sr-only">Round counts stay fixed until you start a new round. Changing this selection starts a new round from the cards currently in your deck.</p>
      {!session.cardIds.length ? <div className="fc-empty"><h2>{deck.cards.length ? "No cards in this selection" : "Your first card starts here"}</h2><p>{deck.cards.length ? "Star cards as you study, or choose all cards to start a full round." : "Add a question and answer, or import a whole set from your notes."}</p><button className="fc-button fc-primary" onClick={deck.cards.length ? () => start("all") : onEdit}>{deck.cards.length ? "Study all cards" : "Add cards"}</button></div>
        : session.completed ? <div className="fc-complete"><div className="fc-complete-icon"><CheckCheck size={30} /></div><h2 ref={completion} tabIndex={-1}>{learnMode && learnReviewRound ? "Targeted practice complete" : "Round complete"}</h2><p>{summary.graded ? learnMode && learnReviewRound ? "You’ve revisited the answers you missed. Choose another retry if you want more practice." : "A little more familiar, one card at a time." : "You’ve viewed every card in this round. Grade cards next time to track your recall."}</p><div className="fc-results"><div><strong>{summary.studied}</strong><span>Studied</span></div><div><strong>{summary.known}</strong><span>Known</span></div><div><strong>{summary.needsReview}</strong><span>Need review</span></div><div><strong>{summary.graded ? summary.percentage + "%" : "—"}</strong><span>Of graded cards known</span></div></div>{summary.graded < session.cardIds.length && <p>{summary.graded} of {session.cardIds.length} cards graded in this round.</p>}<div className="fc-centered-actions"><button className="fc-button fc-primary" onClick={() => restart()}><RotateCcw size={16} /> Start again</button>{summary.needsReview > 0 && <button className="fc-button" onClick={() => { stop(); const ids = session.cardIds.filter((id) => session.grades[id] === "review"); if (learnMode) { setTypedAnswer(""); setTypedMatch(null); dispatch({ type: "start", session: createStudySessionForCards(ids) }); } else { setFilter("missed"); dispatch({ type: "start", session: createStudySessionForCards(ids) }); } }}> {learnMode ? "Retry" : "Review"} {summary.needsReview} missed</button>}</div></div>
          : card ? <>
            <div className="fc-round-progress"><span className="fc-round-graded">{summary.graded} / {session.cardIds.length} graded</span><span className="fc-progress-stat fc-progress-stat--review"><strong>{summary.needsReview}</strong> Still learning</span><span className="fc-progress-stat fc-progress-stat--known">Know <strong>{summary.known}</strong></span></div>
            <StudyCard key={card.id} card={card} flipped={session.flipped} reversed={reversed} starred={!!history[deck.id]?.[card.id]?.starred} tinted={tinted} audioSupported={audioSupported} canReveal={!learnMode || session.flipped} onFlip={flip} onStar={() => onStar(card.id)} onSpeak={() => speak()} onMove={(delta) => { stop(); setTypedAnswer(""); setTypedMatch(null); dispatch({ type: "move", delta }); }} />
            {learnMode && !session.flipped && <form className="fc-typed-practice" onSubmit={checkTypedAnswer}><label htmlFor="fc-typed-answer">Type your answer</label><textarea id="fc-typed-answer" aria-label="Type your answer" rows={2} value={typedAnswer} onChange={(event) => setTypedAnswer(event.target.value)} placeholder="Write what you remember…"/><div className="fc-typed-actions"><button className="fc-button fc-primary" type="submit" disabled={!typedAnswer.trim()}><Check size={16}/> Check answer</button><button className="fc-button" type="button" onClick={revealUnknownAnswer}>I don’t know</button></div></form>}
            {learnMode && session.flipped && typedMatch !== null && <div className={"fc-typed-feedback" + (typedMatch ? " is-match" : "")}>
              {typedAnswer.trim() && <p className="fc-typed-response"><strong>Your answer:</strong> {typedAnswer}</p>}
              <p>{typedMatch ? "Your answer matches the card." : typedAnswer.trim() ? "Compare your response with the answer, then choose how well you recalled it." : "No answer submitted. Mark Still learning to practice this card again."}</p>
            </div>}
            <div className="fc-card-controls-row"><div className="fc-grade-actions">
              {session.flipped ? <><button className="fc-button fc-review fc-grade-icon" aria-label="Still learning — move to review" title="Still learning (1)" onClick={() => grade("review")}><X size={24} aria-hidden="true" /><span className="sr-only">Still learning</span><kbd>1</kbd></button><button className="fc-button fc-primary fc-grade-icon" aria-label="Know it — mark known" title="Know it (2)" onClick={() => grade("known")}><Check size={24} aria-hidden="true" /><span className="sr-only">Know it</span><kbd>2</kbd></button></> : learnMode ? null : <button className="fc-button fc-primary fc-reveal" onClick={flip}><Eye size={18} aria-hidden="true" />Reveal answer</button>}
            </div><div className="fc-player"><div className="fc-player-side"><button className={"fc-icon fc-player-control" + (shuffled ? " is-active" : "")} aria-label="Shuffle cards" aria-pressed={shuffled} title="Shuffle starts a new round" onClick={() => restart(!shuffled)}><Shuffle size={18} /></button><button className="fc-icon fc-player-control" aria-label={playing ? "Pause autoplay" : "Start autoplay"} aria-pressed={playing} disabled={learnMode} title={learnMode ? "Autoplay is paused in Learn mode" : playing ? "Pause autoplay" : "Start autoplay"} onClick={() => { if (playing) stop(); else setPlaying(true); }}>{playing ? <Pause size={18} /> : <Play size={18} />}</button></div></div></div>
          </> : null}
      <p className="sr-only" role="status">{session.flipped && !session.completed ? "Answer: " + sideText : feedback}</p>
    </section>
  );
}
