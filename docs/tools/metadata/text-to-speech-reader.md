---
tool: text-to-speech-reader
name: "Speech Studio"
classification: studio
subject: "Audio"
route: /tools/speech
priority: flagship-candidate
review_status: implementation-in-progress
last_substantive_review: 2026-12-31
maturity: M2
---

# Speech Studio

## External references

- [MDN: SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) — browser API reference for available voices and direct playback.
- [NaturalReader feature overview](https://help.naturalreaders.com/en/articles/8823808-what-features-are-available-in-naturalreader-ai-text-to-speech-personal-version) — text editing, voice selection, follow-along listening, and export interaction references.
- [ElevenLabs Studio overview](https://elevenlabs.io/docs/eleven-creative/products/studio) — script, voice assignment, captions, timeline, and export workflow reference.
- [Speechify Studio pricing and plan comparison](https://speechify.com/pricing-studio/) — Studio credits and export/rights restrictions; vendor terms and plans can change.
- [Murf pricing](https://murf.ai/pricing) and [Studio workflow](https://help.murf.ai/murf-studio-basics) — script-block workflow and plan-dependent download/commercial restrictions; verify at selection time.

- [SpeechGen](https://speechgen.io/en/node/faq/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Documents audio-format and sample-rate choices and sentence-level regeneration; benchmark explicit format settings, regeneration state and clear file naming without importing its cloud service.

- [W3C SSML 1.1](https://www.w3.org/TR/speech-synthesis11/) — **technical standard, reviewed 2026-12-28.** Explicit distinctions between pronunciation, pause, language, rate and voice; use as a vocabulary for future supported setting contracts, not evidence that Kokoro accepts arbitrary markup.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Open-source implementation research (reviewed 2026-12-08)

Repository code is not the same license as dependencies, model weights, voice assets, or training data. The notes below are initial source review, not legal advice; recheck pinned revisions and every artifact before adopting or redistributing anything.

| Reference and relevant paths | What its implementation offers | License, browser fit, limits, reuse decision |
| --- | --- | --- |
| [Speech Note](https://github.com/mkiol/dsnote), `src/*_engine.cpp/.hpp`, `config/models.json`, `src/speech_service.cpp` | Large local TTS/STT/translation engine catalog; metadata driven downloadable models with size and checksums; native speech service. | App MPL-2.0; each engine/runtime/model has its own terms, including GPL/AGPL components. Qt/C++ desktop/Sailfish, not a browser runtime. Useful catalog lifecycle and explicit engine separation patterns; adapting engines is high effort and license-by-license. Next: revisit as an ASR/model-catalog research source, not a code dependency. |
| [Supertonic](https://github.com/supertone-oss-archive/supertonic), `web/` | Real browser inference with ONNX Runtime Web; WebGPU/WASM, separate duration/text/vector/vocoder assets, voice-style data, and local WAV construction. | Repository MIT; separate Supertonic 3 weights use OpenRAIL-M restrictions and voice/style terms must be verified independently. Browser implementation exists. Repository was archived 2026-09-09; model assets now use the archive. Medium integration: strongest direct browser-model candidate in this list, but maintenance risk and terms matter. Next: add to model evaluation queue; inspect the pinned browser demo and benchmark before integration. |
| [VoiceStudio](https://github.com/debpalash/VoiceStudio), `electron/`, `backend/`, engine guides | Extensive production workflows: projects, audiobooks, multi-voice, batch generation, pronunciation, transcription, model install/unload and device monitoring. | App AGPL-3.0-only; model/dependency/voice assets separately licensed. Default OmniVoice card weights are CC-BY-NC; tokenizer terms add further restrictions. Desktop Electron + Python/native backend; not browser-local. High integration and license risk. Next: workflow reference only; do not reuse default model assets. |
| [Out Loud](https://github.com/light-cloud-com/out-loud), TTS worker, Electron main process, local API, browser extensions | Kokoro worker lifecycle, pause markup, voice blending, local extension API, accessibility modes. | App PolyForm Noncommercial 1.0; bundled Kokoro, espeak-ng, ONNX and other components retain separate terms. Inference is in a native Electron worker; extensions call its localhost API and do not implement browser inference. Not eligible for Lycium code reuse. Next: compare UX patterns only; do not integrate. |
| [LocalVoice Studio](https://github.com/Archetipo95/localvoice-studio), worker/model-loading path, tests | Browser Kokoro studio; Worker, WebGPU preference with WASM retry, local model cache, responsive UI, mock-device and accessibility tests. | README identifies Kokoro/`kokoro-js`/Transformers.js/ONNX; Kokoro weights Apache-2.0 and runtime licenses remain separate. App license file exists but the license text was not verified in this pass; treat app reuse as UNVERIFIED. Browser-local. Next: inspect worker protocol and a11y test ideas; do not copy code until app license is verified. |
| [Textusound](https://github.com/mmacy/textusound), worker protocol, generation/cache and player | Very close browser Kokoro workflow; off-thread inference, browser model caching, sentence chunking, live seek/progress, local WAV, keyboard/screen-reader transport and save picker. | App CC0; Kokoro, `kokoro-js`, Transformers.js Apache-2.0; fonts OFL-1.1. Browser Chrome/Edge WebGPU and Firefox/Safari WASM. The overlap is high, so prefer targeted study of cache/job invalidation, file-save activation, and accessible seeking over copying a second application. Next: compare the worker protocol to Lycium before changing buffering/export. |
| [TTS Studio](https://github.com/opengptloop/tts-studio), `src/tts_studio/engines/`, routers, `frontend/src/pages/` | Multi-engine Kokoro/Kitten/Pocket/Piper dispatch, downloadable model/voice catalogs, load/unload, system telemetry, jobs, file exports, local OpenAI-compatible API. | `pyproject.toml` declares no license and repo root shows no LICENSE: application license UNVERIFIED. Model/package/voice licenses vary; README explicitly defers to upstream. Python/FastAPI runs inference locally on the host; the web UI is a frontend to that service, not browser-local inference. High integration/hosting mismatch. Next: inspect provider capability tables and model lifecycle patterns only; no dependency. |
| [Handy](https://github.com/cjpais/Handy), Tauri/Rust backend and model setup | Offline speech-to-text desktop dictation; Whisper or Parakeet selection, Silero VAD, device acceleration, downloads and global shortcut insertion. | App MIT; Whisper.cpp MIT; model weights and Silero assets need their own pinned terms. Desktop OS integration, not browser inference. Medium/high porting effort. Next: reference model lifecycle/VAD separation for the future STT product, no code import. |
| [Vibe](https://github.com/thewh1teagle/vibe), `server/`, local HTTP API and desktop app | Local audio/video transcription, batch jobs, timestamped/subtitle formats, model choice, diarization and optional local AI; a companion runner can load/unload models. | App MIT; bundled engine, models, diarization and optional AI/API components have separate licenses and privacy/cost behavior. Native desktop/server, not browser-local. Next: use as STT output/workflow reference; inspect artifact licenses before considering any runtime. |

### Pinned browser worker follow-up — 2026-12-28

- Textusound, commit `20a6a5e688b235743b4097112790178928ded395`: verified [worker source](https://github.com/mmacy/textusound/blob/20a6a5e688b235743b4097112790178928ded395/src/tts.worker.js), [package manifest](https://github.com/mmacy/textusound/blob/20a6a5e688b235743b4097112790178928ded395/package.json), and actual [CC0 1.0 Universal license](https://github.com/mmacy/textusound/blob/20a6a5e688b235743b4097112790178928ded395/LICENSE). The worker has explicit job IDs, cancellation checks, WebGPU-to-WASM loading and chunk-level message delivery. No upstream test file was identified in the repository tree; do not infer its test coverage. CC0 applies only to covered application code, not the Kokoro weights, voice data or packages; dependent rights, current maintenance/security, measured browser support and redistribution obligations remain unverified. **Reference-only:** not a dependency, copy or fork. Prefer testing the same job invalidation/resource lifecycle in our existing worker before considering any selective adaptation.

### Browser inference comparison with Lycium

Lycium already uses the same basic `kokoro-js` + worker + WebGPU/WASM architecture seen in Textusound and LocalVoice Studio. Reuse opportunity is algorithmic rather than adding another Kokoro implementation: compare browser cache versioning, worker job invalidation/cancellation, accessible timeline controls and file-save flows. Supertonic is genuinely a different browser model and the only high-priority direct candidate from these repositories; its archived status, model terms, pronunciation and sustained performance must be resolved first. Speech Note and desktop multi-engine projects are not evidence that their engines run in a web worker.

### Additional product identities (reviewed 2026-12-08)

- [ElevenReader](https://elevenlabs.io/docs/help-center/product/mobile-apps/elevenreader/what-is-elevenreader) is the reading/library product: documents, webpages, scanned text and ebooks across mobile and web. Keep it distinct from ElevenLabs Studio, which targets audio creation/editing.
- [CastReader](https://castreader.com/) is a reader for web pages and files (PDF/EPUB/Word/TXT), with extension/mobile workflows and paid monthly listening; it is not the similarly named casting software.
- [TTSMaker](https://ttsmaker.app/terms/) now names a web service with browser-local Supertonic 3 voices and separate cloud voices/transcription. The distinct [ttsmaker.com](https://ttsmaker.com/terms-of-service) service has different terms and legacy API/product surfaces. Do not merge their claims: `.app` says no public API/bots, browser model OpenRAIL-M restrictions; cloud output rights are not granted by that model license.
- [Balabolka](https://www.cross-plus-a.com/license.htm) is a Windows desktop shell over installed SAPI/other voices. Its own license prohibits incorporating Balabolka/utilities into other software; voice rights are separate. No browser code reuse.
- [Speech Central](https://speechcentral.net/) is a native document/web reader with file import, bookmarks/comments, accessibility, offline system voices and optional cloud voices; app/store terms differ by platform. Useful for Library Reader scope, not TTS engine reuse.
- [Intelligent Speaker](https://intelligent-speaker.com/) is a browser extension and listening feed for webpages/files, with downloadable/cache playback; its marketing privacy claim is not a local-inference guarantee. Treat synthesis as provider-backed unless verified otherwise.
- [Audioread](https://audioread.com/pricing) is a hosted article/PDF/email-to-audio reader; confirm current import limits, data handling and subscription at use time. No public browser engine was identified.
- [Peech](https://getpeech.com/) is a mobile-first document/OCR and audiobook reader (PDF/EPUB/DOCX/PPTX/text/photos); its model and export terms need separate review. It is a reader reference, not an open runtime.
- [Readvox](https://readvox.com/) and [Readvox web reader](https://kt-apps.com/readvox/) refer to overlapping but not clearly identical offerings. The latter says web imports use selectable-text PDFs and device voices/local library; OCR and background playback are mobile-only. Resolve publisher/product identity before claims or integration.
- “Udderance” resolves to [Udderance AAC](https://github.com/divestedcg/udderance-android-wrapper), an Android offline communication tool, not a general audiobook studio. Wrapper AGPL-3.0-or-later; underlying speech engines/voices are separate.
- “SherpaTTS” is ambiguous between Android engine products and the [sherpa-onnx runtime](https://github.com/k2-fsa/sherpa-onnx), which has browser WASM support for some models/tasks. Runtime compatibility does not grant rights to model/voice assets; verify each. Keep on STT/TTS evaluation list, not selected for integration yet.
- “Text2Audio” is a generic product name with multiple unrelated services; no unique canonical source was established from the supplied name. Request a specific URL before evaluating it.
- [DocsToAudio](https://docstoaudio.online/) is a document-to-audiobook web service with chapter/M4B workflows. Its [privacy policy](https://docstoaudio.online/privacy) says online text is sent to external speech providers and background conversion stores parsed chapter text; it is a hosted workflow reference, not a local/privacy implementation template.
- [Wondercraft](https://www.wondercraft.ai/audiobook) is a hosted collaborative audio production workspace: PDF/EPUB import, voice assignment, timeline, music/SFX, sharing and paid credits/plans. It broadens the production benchmark beyond a single TTS output player; no open implementation is supplied.

### Prioritized comparative workflow checks — 2026-12-28

The product and implementation catalog is already extensive; avoid adding general readers to meet a count. Reviewed current source at main `26d690e` and first-party documentation, not a hands-on listening or comparison pass. Preserve existing quality scope/evidence, shared `speechService.ts` and educational text normalization primitive (`SVC-01C`).

1. **Essential production reliability (ElevenLabs Studio/SpeechGen/Textusound):** `useSpeechStudioSession.ts`, `textToSpeechSections.ts` and matching model tests should exercise three paragraphs with distinct content, then edit one, cancel during its regeneration and retry. Completed unchanged sections stay playable and retain their identity, superseded worker messages never replace current audio, modified/pending sections are marked honestly, and a complete WAV/MP3 cannot silently omit stale or unfinished sections. Verify playback/export artifact in a real browser; use downloaded model/voice only under existing terms.
2. **Common transport workflow (NaturalReader/Murf):** inspect `SpeechStudioTransport.tsx` and `speechStudioTimeline.ts` with variable section duration. Seek across paragraph boundaries during/after progressive generation; compare section indicator, elapsed/total duration, pause/resume and keyboard access. Distinguish generation speed from playback rate; check narrow screens and ensure script editor remains usable. Compare the workflow without copying another product's account UI.
3. **Differentiation candidate (SSML/SVC-01C):** assemble an independent education sample covering chemical formulas, numerical units and equations, preserving written text separately from the spoken normalization. Listen to multiple voice/backend samples, report incorrect readings rather than inferring pronunciation from successful waveforms, and compare with device speech. Introduce per-token overrides or pause controls only after testing engine support; never imply complete SSML or cloud-free model/voice rights from documentation.

## Existing capability audit

- Flashcards uses browser `speechSynthesis` for card playback; keep it as a direct-play option.
- The Lecture Player retains synchronized lesson narration, captions, and scene transitions. This studio is not a parallel lecture player.
- The shared browser-local `speechService` exposes Kokoro model/voice metadata, explicit backend and precision settings, load/unload, generation, measured audio duration, progress, and diagnostics.
- Kokoro `RawAudio.toBlob()` produces mono 24 kHz IEEE float PCM WAV. The export helper validates format headers and assembles a new WAV container from audio sample payloads instead of concatenating whole WAV files.

## Product scope

Generate long-form speech locally. The current studio includes a substantial text editor, word/character counts, estimated duration, opt-in draft persistence, the implemented Kokoro model and its 28 English voices, on-demand voice previews, separate synthesis and playback speed, advanced backend/precision selection, model download/initialization progress, sentence-aware generation chunks, progressive playback, cancellation/retry, and full-passage WAV export.

Speed reading, reading ruler, and device speech playback remain available under secondary Reading Aids.

Speech Studio is the long-form, local audio production workspace. The compact Speech Reader is a separate Quick Tools surface for short paste-and-listen tasks, backed by the same shared speech service. Library document reading, OCR, bookmarks, and chapter navigation remain Library Reader responsibilities unless an audited workflow shows otherwise.

## Competitive maturity assessment

- **Maturity:** M2 — independently useful. This is not a claim of competitive parity. Existing Chrome/Apple Silicon evidence demonstrates real local neural generation, voice selection, progressive segment playback, and a valid downloadable WAV without account, API key, quota, or hosted inference. The promoted Studio and compact Reader now render at desktop/mobile widths in the light theme; this confirms layout and route availability, not full usability or output quality.
- **Scope and core workflows:** Enter or paste long-form text → select a Kokoro voice and supported device configuration → generate/cancel/retry segmented speech → listen/seek through generated segments → download WAV. Compact workflow: paste a short passage → select voice → generate locally → listen/download.
- **Capability comparison (reviewed 2026-12-08):**

  | Workflow capability | Lycium Speech Studio | ElevenLabs Studio | NaturalReader Personal | Speechify Studio | Murf Studio |
  | --- | --- | --- | --- | --- | --- |
  | Script editing and voice selection | One script, one Kokoro voice per generation | Script blocks can use voices/models; edits can require regeneration | Document/library reading and voice selection | Creative Studio editor and voice options | Script blocks/sub-blocks and voice assignment |
  | Local private neural generation | Yes, browser-local Kokoro | Hosted vendor service | Hosted product workflow; personal use terms apply | Hosted product workflow | Hosted product workflow |
  | Progressive long-form listening | Yes, completed segments can play while generation continues | Studio timeline/caption workflow; plan/service dependent | Follow-along document reading | Studio project workflow | Preview block workflow |
  | Section-level editing/regeneration | Sentence-aware segments; no rich section timeline yet | Script/caption workflow | Document reading focus | Project/voiceover workflow | Script blocks |
  | Download formats | WAV only; MP3 not implemented | MP3/WAV options vary by tier/quality | Personal MP3 export restrictions and plan limits apply | MP3 export restricted by plan | Downloads restricted by plan |
  | Documents/OCR/history/project organization | Not yet | Studio projects and media workflows | Document imports/library; paid restrictions vary | Studio projects | Studio projects |

- **Evidence and limitations:** Official product pages above checked on 2026-12-08. NaturalReader's official materials state personal voices/output are for private personal listening and separately describe paid/limited exports; Speechify's Studio pricing documents credit and export/rights distinctions; Murf's pricing is dynamic and must be rechecked before a user-facing comparison. Vendor marketing is not independent quality evidence. No controlled blind audio-quality comparison is complete.
- **Capability gaps:** no verified second model, no model/voice assignment per paragraph, no selected-text generation or segment-level regenerate UI, no MP3 encoder/export, no document import/OCR, project files, sections, bookmarks, offline package management, or cross-device history.
- **Usability/visual gaps:** light-theme desktop/mobile layouts were reviewed; dark theme and assistive-technology behavior remain unverified. Audio controls are not yet a true persistent transport independent of editor scroll. Voice discovery is a long select rather than searchable/filterable previews.
- **Performance/reliability gaps:** measured generation is useful on Apple Silicon WebGPU, but peak memory, sustained slow-device results, WASM flow, full downloaded WAV verification, and same-passage Lecture Player comparison remain open. Audio quality and scientific pronunciation need human listening review.
- **Differentiation:** local generation with no account, generation quota, or hosted inference; maintain an explicit privacy boundary and interoperable WAV output.
- **Prioritized work:** (1) complete the generation/cancel/retry/settings/output test matrix, dark theme, and human voice review; (2) verify total export quality and memory; (3) evaluate encoder licensing and MP3 without making it a dependency for existing WAV; (4) only then benchmark a second model.
- **M3 advancement conditions:** complete the above functional/output/browser/reliability checks, resolve critical usability and accessibility issues, and document limitations with reproducible evidence. M4 additionally requires controlled task and output comparisons showing credible results against dedicated TTS products across a clearly bounded use case.

## Constraints and verified limitations

- Model downloads, WebGPU support, quality, and generation speed depend on the browser, device, available memory, and network.
- Automatic inference reports unsupported WebGPU conditions; it does not silently substitute device speech. WASM is explicitly selectable but may generate slower than playback.
- Draft saving is off by default. Generated audio remains in browser memory and the bounded local audio cache.
- Kokoro currently reports measured waveform duration only. It does not provide native progressive streaming, word alignment, or sentence timing through this adapter.
- WAV and MP3 exports are supported locally: WAV rebuilds PCM slices with zero encoder overhead, and MP3 dynamically imports `@breezystack/lamejs` (`Mp3Encoder`) with selectable bitrates (96/128/192/256 kbps) and ID3v2.3 metadata (`TIT2`, `TPE1`, `TALB`, `TENC`, `TYER`, `TLEN`).
- Voice quality and sustained multi-minute studio generation have not yet received human listening and long-run verification. Do not publish quality tiers before evaluation.
- Keep lecture playback in the unified Lecture Player; do not upload user text or imply cloud synchronization.

## Acceptance checklist

- [x] Verify actual Kokoro generation and a Bella voice preview in Chrome on Apple Silicon/WebGPU.
- [ ] Verify previews for multiple voices.
- [x] Verify progressive two-segment generation, audio playback/pause, warm model reuse, and WAV download.
- [ ] Verify seeking, playback rate, cancellation, retry, explicit WASM, and unsupported WebGPU errors.
- [x] Validate an exported multi-segment WAV container, sample rate, channels, encoding, data length, and duration.
- [ ] Validate downloaded WAV browser playback and long-form export integrity.
- [x] Inspect standalone and Quick Tools layouts in the light theme at desktop/mobile widths.
- [ ] Inspect dark theme, keyboard navigation, assistive technology, and Quick Tools popup discoverability.
- [ ] Compare the same passage and settings in the isolated benchmark, this studio, and Lecture Player; record sustained throughput, queue time, audio preparation, UI responsiveness, and measurable memory.
- [ ] Verify model unload releases worker resources without losing completed audio.
- [x] Inspect promoted Speech Studio and compact Speech Reader in Chrome desktop/mobile in the light theme; confirm the legacy URL opens the promoted workspace.
- [ ] Inspect dark theme, keyboard navigation, assistive technology, and Quick Tools popup discoverability.

## Improvement history

2026-12-10 — Speech Studio safety and workspace pass: disabled Klein generation and preview pending a correct implementation of its official 178-symbol IPA frontend and StyleTTS2/ISTFTNet inference contract; replaced the worker's fabricated silent-output fallback with an explicit fatal error; added a primary Read Aloud action, collapsed section navigation, and a waveform computed from decoded generated samples. This pass reuses the existing shared `speechService`, model worker boundary, and segment transport. Layout direction uses the user-provided proposal and the reviewed [ElevenLabs TTS workflow](https://elevenlabs.io/docs/eleven-creative/playground/text-to-speech) and [Studio paragraph voice controls](https://elevenlabs.io/docs/help-center/product/studio/studio/how-can-i-change-the-voice-and-settings-across-multiple-paragraphs-in-studio); documentation review is not a hands-on audit of those products. Rendered review, listening tests, and sustained performance measurements remain pending.

2026-12-10 — Speech Studio safety and workspace pass: disabled Klein generation and preview pending a correct implementation of its official 178-symbol IPA frontend and StyleTTS2/ISTFTNet inference contract; replaced the worker's fabricated silent-output fallback with an explicit fatal error; added a primary Read Aloud action, collapsed section navigation, and a waveform computed from decoded generated samples. This pass reuses the existing shared `speechService`, model worker boundary, and segment transport. Layout direction uses the user-provided proposal and the reviewed [ElevenLabs TTS workflow](https://elevenlabs.io/docs/eleven-creative/playground/text-to-speech) and [Studio paragraph voice controls](https://elevenlabs.io/docs/help-center/product/studio/studio/how-can-i-change-the-voice-and-settings-across-multiple-paragraphs-in-studio); documentation review is not a hands-on audit of those products. Rendered review, listening tests, and sustained performance measurements remain pending.

2026-12-09 (Batch 26): Implemented all three first-cycle refinements across Speech Studio: (1) refactored workspace (`TextToSpeechReader.tsx`, `SpeechStudioSidebar.tsx`, `SpeechStudioTransport.tsx`, `textToSpeechReader.css`, `speechStudioWorkspace.css`) around the main script editor, a collapsible Voice & Settings sidebar (`aria-expanded`), and a compact sticky-bottom audio transport bar (`position: sticky; bottom: 0` in its own footer dock below scrollable content so it does not overlap editable script text); (2) added paragraph-level section tracking (`textToSpeechSections.ts`, `SpeechSectionList.tsx`, `useSpeechStudioSession.ts`) tracking `generated`, `modified`, `pending`, `generating`, and `error` states, preserving untouched paragraph audio on edits, and supporting single-section or checkbox-selected paragraph regeneration; (3) added browser-local MP3 export (`assembleMp3`, `buildId3v2Tag` in `textToSpeechAudio.ts`) via dynamically imported `@breezystack/lamejs` alongside WAV export with selectable bitrates (96, 128, 192, 256 kbps) and ID3v2.3 metadata. Verified with `tsc --noEmit`, focused `textToSpeechAudio.test.ts` + `textToSpeechReaderModel.test.ts` (11/11 tests passing, confirming WAV assembly, ID3v2.3 header structure, valid MPEG frame sync bytes, bitrate sizing, and paragraph section reconciliation), all 115 Vitest files / 608 app tests, 77-tool metadata parity, and `node scripts/check-loc.mjs`. Live browser synthesis/listening playback and full interactive responsive verification across themes remain pending outside headless deterministic checks.

2026-12-08 — Reference-first visual pass: reviewed current [ElevenCreative Studio documentation](https://elevenlabs.io/docs/eleven-creative/products/studio) and its documented Audio project organization (script, contextual settings, chapters, and timeline); this was documentation review, not a logged-in hands-on inspection. The live Lycium Studio desktop render showed the complete audio/settings panel sticking over the text editor during scroll. Removed that sticky overlap in the Studio-specific stylesheet; post-change desktop rendering and computed style confirmed the panel is `position: static` and follows the editor in document flow. Mobile and dark-theme post-change review remain open; no maturity change is implied. Next design review: evaluate a compact persistent transport separately from the full generation panel, then inspect script editing at dark theme and on mobile.

2026-12-08: promoted the existing local Kokoro experience to the Speech Studio registry and `/tools/speech`, preserved `/utilities/text-to-speech-reader` as a compatibility page, and added a compact `/utilities/speech-reader` Quick Tools surface backed by the same `speechService`. The compact surface reuses the existing voice preference and does not load or persist script text. Verified all three routes in Chrome at desktop/mobile sizes with the light theme; the promoted workspace keeps its two-column desktop layout and stacks controls on mobile. TypeScript, metadata validation, the LOC guard, whitespace validation, and 567 app tests pass. Static export, dark theme, accessibility interaction, and generation/error handling through the promoted routes remain pending.

2026-12-07: replaced the reader’s primary browser-only speech path with the shared Kokoro service while retaining device speech as a separate reading aid. The public utility route and registry ID remain stable. Typecheck, focused chunking/WAV/service tests (9 tests), metadata coverage (76 tools), and production build pass. The build retains a warning from `kokoro-js` about direct `import.meta` access in the existing worker import chain.

Integrated browser sample (Chrome, Apple Silicon, WebGPU fp32): cold model load 10.21 s; an initial 15.1 s generated audio sample took 5.87 s (RTF 0.390). A warm two-chunk sample reported 3.73 s for its last segment (RTF 0.168) and assembled to 47.425 s / 4.55 MB. The WAV is RIFF/WAVE IEEE float, mono, 24 kHz. A 7 s Bella preview generated in 1.56 s (RTF 0.217). Two-chunk progressive readiness, sentence display, playback/pause, seek, timeline advancement, and download were observed in the integrated UI.

Sustained integrated run: a cache-resistant 959-word fixture produced 7:21 of audio over 21 segments. During active monitoring, 21/21 segments completed with WebGPU still active and no fallback; per-segment RTF samples were 0.161–0.189, with the final segment at 1.66 s / RTF 0.165. The app had enough generated audio to seek to 0:10 and play with continuous timeline movement and synchronized sentence display. Runtime diagnostics accumulate generation and cache metrics across the page session, so these per-segment numbers should not be presented as a precisely timed aggregate. Duplicate-text cache replay was also observed and excluded from claims about fresh inference. This does not measure peak memory or prove uninterrupted playback for the full 7:21.

Remaining verification: measurable memory, the same-passage Lecture Player comparison, the complete settings/error/cancellation matrix, WASM fallback, downloaded-file playback, multiple-voice listening, voice-quality review, and light-theme/Quick Tools rendering. Do not mark this tool production-accepted until these are exercised; retain the browser narration alternative and report that runtime/browser/device differences can affect results.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Professional workspace — Script editor as the main surface, collapsible voice/settings sidebar and a compact persistent audio transport. Avoid the previous sticky panel overlap.
- [x] Section-level generation — Allow users to regenerate selected paragraphs without regenerating the entire script. Track generated, modified and pending sections.
- [x] MP3 export — Introduce a verified browser-compatible encoder alongside WAV, with selectable export quality and correct metadata.

## 2026-12-26 scoped improvements

- Competitive workflow reference: [ElevenLabs Studio](https://elevenlabs.io/docs/eleven-creative/products/studio) and [import formats](https://elevenlabs.io/docs/help-center/product/studio/studio/which-file-formats-can-i-import-with-studio) document script/document imports. Implement the narrower interoperable plain-text workflow without changing speech engines or borrowing implementation code.
- Import TXT appends without destroying the current script, rejects empty/binary/oversized input (1 MiB), and discards asynchronous import if the user edits or selects another file. Download TXT preserves editable script independently of audio synthesis. Candidate browser regression imports Unicode, verifies existing content and filename. No maturity promotion.

Verification pending combined desktop/mobile browser and production release checks. No new dependency or copied source; existing browser primitives reused.


## 2026-12-31 scoped refinement

- Reference coverage reviewed against existing tier floor; existing references sufficient. Existing ElevenLabs Studio import workflow and NaturalReader provide useful script-import references. Existing speech engines not modified; native TextDecoder fatal UTF-8 decoding suffices; no source copy or new dependency.
- Reject invalid UTF-8 rather than silently importing replacement characters and preserve valid Unicode/BOM text without damaging the existing script. Model regression covers binary/empty/invalid UTF-8 and browser test confirms valid import/export bytes. No generated audio, voice quality, or synthesis inference is assessed in this pass.
- Acceptance: e2e/dec31-media.spec.ts; combined hosted/browser verification pending, no maturity promotion.
