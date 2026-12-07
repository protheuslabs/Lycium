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
- Published audio: versioned media asset associated with the exact script revision and provider configuration.
- Timing manifest: verified sentence and scene offsets for that exact audio/script revision; optional word offsets only where alignment has been measured.

For old documents, absent optional text fields mean use canonical `text`. A spoken-text override changes narration but not the canonical academic notation. Because speech boundaries are not automatically aligned to transcript wording, suppress word-level highlighting unless a verified mapping exists. Sentence and scene changes require real provider boundaries, authored clip boundaries, or a validated alignment result.

## Production and publication path

Build on the existing staged authoring and immutable Slideshow artifact workflow:

1. Validate the canonical lecture and separate spoken/caption representations.
2. Generate narration during course production, using a selected provider and reusable output cache keyed by script and voice configuration.
3. Establish sentence and cue timing from provider alignment, known segment boundaries, or a maintained forced-alignment library. Record when alignment is unavailable.
4. Review the audio and visual synchronization; do not certify voice quality from automated tests.
5. Publish audio and timing as versioned assets associated with the Slideshow revision. Avoid embedding audio bytes in the JSON document.
6. Have learner playback fetch the published asset; playback must not require an AI account or generate speech on demand.

Investigate and reuse existing Supabase Storage and artifact-version publication conventions. The existing artifact repository versions JSON documents but currently has no narration asset association; the existing library storage buckets serve library resources and should not be repurposed without checking their access and licensing contracts. Add only the storage metadata and access policy needed for lecture assets.

Provider choice is an evidence-based production decision. Compare actual audio on technical, long-form, voice, language, hardware, cost, licensing, and alignment dimensions. Browser speech remains a development/accessibility fallback and is not the quality baseline for published lectures. Keep provider secrets server-side.

## Verification and acceptance

Deterministic checks cover document and timing-manifest validation, script/audio revision matching, cache invalidation, partial regeneration, failure handling, seeking in both directions, pause/resume, speed, captions, cue reconstruction, mixed video/native scenes, and the same single playhead. Browser review covers desktop and mobile, fullscreen, keyboard and pointer/touch input, interrupted or unavailable audio, and embedded tools remaining passive.

For the long-term equivalence review, capture the same benchmark lecture as native playback and rendered video. Compare control placement and behavior, durations, chapter positions, seek results, captions, narration, fullscreen, and visual transitions. Record human listening and viewing review separately from automated contract results. The current implementation status is tracked in the [lecture narration checklist](../course-production/lecture-narration-checklist.md).
