# Lecture narration and synchronization checklist

Persistent implementation record for the [unified lecture playback contract](../architecture/unified-lecture-playback.md). Complete work incrementally through the existing player and artifact workflow; do not create a second playback architecture.

## Audit findings

- [x] Current official OpenAI guidance marks `gpt-4o-mini-tts` deprecated with shutdown on 2027-01-06 and recommends a workflow migration to `gpt-realtime-2.1-mini` through the Realtime API; that model is not supported by the current `/v1/audio/speech` endpoint. This is an urgent compatibility deadline for the existing learner-generated narration route, not evidence that Realtime is the chosen production voice path. [Deprecations](https://developers.openai.com/api/docs/deprecations) · [Text-to-speech guide](https://developers.openai.com/api/docs/guides/text-to-speech)
- [x] Kokoro-82M model listing declares Apache-2.0; review voice/model-card terms and actual sample quality separately before commercial product selection. [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M)
- [x] Existing Slideshow documents have stable ordered sentence IDs, canonical notes, and sentence-start native cues.
- [x] The learner course player has a continuous timeline, passive app embeddings, captions, transcript, fullscreen, and existing video integration.
- [x] Existing OpenAI TTS is authenticated and quota-limited on the API; the browser keeps generated MP3 clips in a per-device cache and requests them during learner playback.
- [ ] Existing learner-generated audio is not a published lecture asset; anonymous learners cannot use the generated voice path.
- [ ] Cached TTS bytes provide duration but no verified sentence/scene timing manifest; sentence cues are not synchronized to generated narration.
- [x] Without authoritative media durations, the current course timeline identifies itself as a position axis and seeks by slide/sentence; it does not show a fabricated total runtime.
- [x] The native Slideshow JSON artifact is versioned and published through the existing educational artifact repository.
- [ ] The current artifact repository has no separate media asset references or immutable timing-manifest association.
- [ ] Library Supabase Storage buckets and publication policies exist, but they are designed for licensed source materials and are not yet evaluated or integrated for narration audio.
- [x] Slideshow now carries optional `spokenText` and `captionText` while keeping canonical `text` as the exact notes transcript. The player uses spoken wording for narration, caption wording for captions, and withholds word highlighting if the strings differ.

## Work sequence

### Phase 1: Provider evaluation and listening samples

- [x] Inspect current TTS deprecation/migration guidance and candidate local providers.
- [x] Verify Kokoro 0.9.4 on Python 3.12, voice availability, Apache-2.0 model license and training-data attribution notes, and Apple Silicon behavior. The isolated environment used MPS inference on this host. Peak process memory was 1.15 GiB. [Kokoro model card](https://huggingface.co/hexgrad/Kokoro-82M)
- [x] Select a 303-word excerpt from Average Atomic Mass revision 2, slides 6–10, with prose, formulas, measured isotope masses, abundance fractions, multiplication, units, pauses, and worked reasoning.
- [x] Generate identical samples for two American and two British Kokoro voices. The files and measurements are in [`narration-evaluation`](narration-evaluation/README.md); measured MPS real-time factors ranged 0.058–0.068 on this host. No provider API cost was incurred for these local samples.
- [ ] Generate an OpenAI Marin sample for the exact same excerpt. This workspace has no authenticated Lycium provider session available to request it.
- [ ] Assess whether another open model merits an audio comparison. Qwen3-TTS offers 0.6B and 1.7B variants and custom voices, but no same-script listening comparison or local resource evaluation has been completed; capability claims alone do not establish better instructional quality.
- [ ] Complete human listening comparison; leave provider selection open until reviewed.

### Phase 2: Production generation

- [ ] Define a bounded provider-neutral generation boundary only after the actual candidate workflow is known.
- [ ] Generate at production time and reuse outputs keyed by canonical/spoken script, provider, model, voice, and settings.
- [ ] Keep credentials server-side; learners never need provider accounts.
- [ ] Support repeatable partial regeneration when a sentence or pronunciation changes.

### Phase 3: Timing and pronunciation

- [x] Preserve canonical academic text separately from optional reviewed spoken wording and caption wording.
- [ ] Compare coherent paragraph generation against sentence segments for prosody and alignment.
- [x] Inspect Kokoro's public inference timing path: its returned token timestamps are derived from predicted durations used for synthesis. The comparison outputs' final predicted token ends are within 0.15 seconds of measured clip duration. [Inference implementation](https://github.com/hexgrad/kokoro/blob/main/kokoro/pipeline.py)
- [ ] Establish verified sentence and scene timing from audio segment boundaries or a maintained alignment implementation.
- [ ] Add an optional validated timing manifest and invalidate it when audio/script/configuration changes.
- [ ] Add cue offsets within a sentence only when an authoring use case and reliable timing source justify them.

### Phase 4: Published assets

- [ ] Extend immutable Slideshow artifact revisions with bounded narration asset references and provenance.
- [ ] Reuse an appropriate existing storage service after validating media access controls and redistribution terms.
- [ ] Validate media type, duration, size, hash, script revision, timing, and publication permissions.
- [ ] Publish efficiently compressed audio plus a timing manifest without embedding media bytes in Slideshow JSON.

### Phase 5: Existing player integration

- [ ] Make validated narration audio the authoritative clock when available, within the existing controller and timeline.
- [ ] Synchronize chapter, scene, sentence, captions, transcript, and deterministic application states on playback and seek.
- [ ] Keep play/pause, click/tap, keyboard, speed, volume, fullscreen, and seek behavior consistent across native and video content.
- [ ] Cover unavailable assets, slow/interrupted networks, provider failure, resume, speed changes, and mixed media.

### Phase 6: Benchmark lecture

- [ ] Choose the strongest reviewed General Chemistry I lecture revision.
- [ ] Produce a narrated multi-scene segment with reviewed pronunciation, captions, and at least one synchronized native demonstration.
- [ ] Inspect actual rendered playback on desktop and mobile; complete human listening review.
- [ ] Compare native playback and a video render of the same lecture against the no-material-difference criterion.
- [ ] Record automation evidence, human review, limitations, and next platform improvements separately.

## Current environment note

At the 2026-12-07 audit, the isolated temporary environment generated the four Kokoro samples linked above using MPS. No OpenAI Marin sample or independent forced-alignment review is available yet. No voice quality or provider is selected. The app repository still has no production-time published audio workflow or associated timing manifest.
