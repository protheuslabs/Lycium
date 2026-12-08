# Unified lecture playback

## Product contract

The learner-facing Lecture Player behaves like a conventional video player regardless of how lecture visuals are produced. Prerecorded video, native Slideshow scenes, deterministic animations, and embedded scientific demonstrations are rendering backends for one virtual video. The viewer should not need to identify the backend.

The long-term acceptance criterion is that replacing a native lecture with a rendered video of the same lecture creates no material difference in learner playback. Compare the same content and viewport for:

- One continuous, seekable timeline with chapter breaks and a single playhead.
- One play/pause controller and one set of media controls.
- Click/tap viewport play/pause, centered transient feedback, keyboard shortcuts, and fullscreen.
- Synchronized narration, captions, and transcript; predictable seek and speed behavior.
- Continuous transitions across native scenes and video segments.
- Equivalent passive demonstrations and no learner-facing authoring or application chrome.

## One document, three modes

Authoring mode edits the Slideshow document, configures tools, scripts animations, and attaches instructional cues. Live presentation mode allows the presenter to operate embedded tools. Lecture playback mode executes authored demonstrations deterministically and exposes only conventional media controls. All three use the same Slideshow document. Learners do not directly manipulate embedded instruments in lecture playback; experimentation belongs in assignments, practical exercises, and standalone Studios.

These permissions are enforced at the parent and embed boundary. In playback, nested application frames cannot intercept player clicks, taps, scroll, or keyboard input. Authored state transitions remain deterministic and are reconstructed on seek. The renderer must not become a second player or expose document management.

## Architecture boundary

Reuse `CourseSlideshowBlock`, its existing continuous `lectureTimeline`, the existing playback controller, `LectureNarrationControls`, the current video-player integration, and Slideshow's validated cue reconstruction. Route source-specific play, pause, seek, speed, duration, and readiness through those existing boundaries. Do not add a parallel playback state machine, media document format, or wholesale rewrite.

Where narration audio is present and validated, its media clock is authoritative. Video backends report their native media position through the existing controller contract. Deterministic visual-only scenes use authored duration/timing metadata; they must never estimate alignment from script character counts or a proportional elapsed-time guess. A missing or unverified timing map is represented as unavailable, not fabricated.

Keep the instructional representations separate:

- `text`: canonical learner transcript, concatenated exactly into legacy slide notes.
- `spokenText`: optional author-reviewed pronunciation or spoken-delivery wording.
- `captionText`: optional learner-facing caption wording.
- Runtime audio: generated sentence segment with its measured waveform duration; source and settings are identified for cache reuse.
- Published audio: optional future versioned media source associated with the exact script revision and provider configuration.
- Timing: use real generated clip boundaries for sentence and scene transitions. Keep word timing unavailable unless independently aligned.

For old documents, absent optional text fields mean use canonical `text`. A spoken-text override changes narration but not the canonical academic notation. Because speech boundaries are not automatically aligned to transcript wording, suppress word-level highlighting unless a verified mapping exists. Sentence and scene changes require real provider boundaries, authored clip boundaries, or a validated alignment result.

## Runtime narration sources

Browser-local generated speech is accessed through the shared `speechService`
registry and API. The service reports actual model/voice capabilities and
measured audio duration; it does not claim streaming, word alignment, or precise
sentence timing when the provider does not return them. Kokoro remains the only
registered generated-audio model. Device speech synthesis is represented as a
playback-only option because it cannot provide an audio file or reliable media
duration. The service keeps generation, model selection, and model lifecycle
separate from lecture playback policy. Other consumers should integrate through
this API rather than creating another inference worker.

See the [shared speech service and model evaluation record](shared-speech-service.md) for the browser worker boundary, license distinctions, and reviewed Kokoro/Supertonic/Phonon/Pocket/Kitten/sherpa-onnx queue.

The current learner source runs Kokoro in a browser worker. It loads only when
generated narration is requested and keeps the worker/model warm across segments.
Automatic mode selects WebGPU when a usable adapter exists. It does not silently
select WASM: on the measured Apple Silicon Chrome setup, WASM q8/q4 did not keep
up with playback. If WebGPU is unavailable or initialization fails, the player
explains the failure and lets the learner retry or explicitly choose the device
voice. This benchmark does not establish that WebGPU is available or fast on all
devices.

The player waits for opening audio, then adapts its target buffer in seconds from
measured generation speed and playback rate. Sequential advancement retains
useful upcoming generation, while an explicit seek prioritizes the new position.
Prefetch can continue across slide boundaries. Generated audio is returned to the
player without waiting for best-effort cache writes or eviction; the browser-local
audio cache is capped at 180 entries and 64 MiB. If generation falls behind, the
playback clock pauses on a conventional buffering state until audio is ready;
voice switching is explicit rather than an automatic response to latency.

Keep one small source boundary in the existing player. It can later select
reviewed published audio or another runtime source without changing the lecture
controller. Do not select paid inference implicitly. OpenAI TTS remains an
authenticated authoring path only; using it for learners requires an explicit
provider, cost, and hosting decision. Pre-generated media can be added later as
an optional source bound to an immutable artifact revision.

Sentence clip boundaries provide timing for captions and native cues.
Kokoro's browser API exposes waveform duration but not verified word alignment,
so word highlighting remains off. Sentence-level synthesis is used to give the
player real synchronization boundaries; paragraph-level generation still needs
a listening and prosody comparison before adoption. Local Apple Silicon Chrome
samples measured WebGPU fp32 at 0.149–0.162 realtime factor, compared with WASM
q8 at 2.547 and q4 at 1.909. These are short individual samples, not a sustained
lecture result. The ten-minute continuous lecture acceptance run, human audio
review, broader device coverage, and complete memory accounting remain open; see
the [narration checklist](../course-production/lecture-narration-checklist.md).

The current Supabase project has separate library buckets with PDF/EPUB/image
restrictions. Do not use them for generated audio. A dedicated public audio
bucket could fit the current Free storage and egress quotas, but it has not been
created and needs measured usage before publication.

## Verification and acceptance

Deterministic checks cover document and timing-manifest validation, script/audio revision matching, cache invalidation, partial regeneration, failure handling, seeking in both directions, pause/resume, speed, captions, cue reconstruction, mixed video/native scenes, and the same single playhead. Browser review covers desktop and mobile, fullscreen, keyboard and pointer/touch input, interrupted or unavailable audio, and embedded tools remaining passive.

For the long-term equivalence review, capture the same benchmark lecture as native playback and rendered video. Compare control placement and behavior, durations, chapter positions, seek results, captions, narration, fullscreen, and visual transitions. Record human listening and viewing review separately from automated contract results. The current implementation status is tracked in the [lecture narration checklist](../course-production/lecture-narration-checklist.md).
