# Lycium lecture quality standard

## Long-term quality goal

Lycium should produce lectures that an independent viewer would choose to watch as ordinary educational videos, learn from, and recommend. The linear presentation must teach its stated objectives through the explanation, visuals, worked examples, and conclusions. Embedded native tools demonstrate authored states passively during lecture playback; viewer manipulation is not required for understanding. Interactivity belongs in live presentations, assignments, and practical exercises where it advances the learning objective.

The learner-facing Lecture Player is a conventional video experience for every source. Treat deterministically rendered scenes as virtual video: one continuous chapter-segmented timeline, one controller, synchronized narration and captions, predictable seeking and speed, seamless transitions, and fullscreen. The long-term equivalence criterion is that replacing a native lecture with a rendered video of the same lecture creates no material difference in learner playback. See the [unified playback contract](../architecture/unified-lecture-playback.md).

## Presentation modes

One native Slideshow document serves three modes. **Authoring mode** provides document editing, native tool configuration, animation authoring, and instructional cue creation. **Live presentation mode** lets the presenter operate embedded tools while teaching. **Lecture playback mode** runs authored demonstrations deterministically and exposes conventional playback controls; embedded applications are passive. Do not create a separate document format for each mode. Preserve mode-specific permissions at the presentation and embedding boundaries.

Use the independently versioned Slideshow document as the lecture source. Treat a slide as an instructional scene or chapter with a clear role in the explanation. Use readable static visuals, progressive drawing, native tools, or video when they serve that role. Demonstrations should run deterministically from authored states. Prefer a few excellent lectures and use suitable existing educational material when it teaches better and its use is permitted. Lycium should develop its own instructional identity.

## Instructional references

| Reference | Quality to emulate | What to look for |
| --- | --- | --- |
| [3Blue1Brown, The Essence of Calculus](https://www.3blue1brown.com/lessons/essence-of-calculus/) | Mathematical intuition and meaningful animation | Follow how successive representations turn the circle-area problem into a relationship the viewer can reason about. Track what stays recognizable as the diagram changes. |
| [Kurzgesagt, video production process](https://kurzgesagt.org/what-we-do?visit=videos) | Visual storytelling and animated explanations | Give each scene a job in the story. Build a clear sequence from question to mechanism to consequence, using a visual motif to help the viewer follow it. |
| [Khan Academy, Introduction to the harmonic series and p series](https://www.youtube.com/watch?v=ArX01dB-Tt0) | Natural handwritten instruction | Reveal notation as the explanation needs it, in an order that lets the learner follow and anticipate the next step. |
| [The Organic Chemistry Tutor, Mole-to-Mole Conversions](https://www.youtube.com/watch?v=3zmeVamEsWI) | Practical examples and sequential problem solving | Show the givens, choice of relationship, units, calculation, and interpretation in the order a learner would solve the problem. |
| [University lectures, MIT Principles of Chemical Science](https://ocw.mit.edu/courses/5-111-principles-of-chemical-science-fall-2008/video_galleries/video-lectures/) | Academic rigor and conceptual depth | State prerequisites, develop definitions and models coherently across lessons, and explain what the model can predict and where its assumptions matter. |

Apply the teaching techniques in original Lycium scenes. Use pacing, clarity, visual continuity, and natural delivery as the baseline for visual decisions. An original, sparse handwritten derivation can meet the goal when it makes the reasoning easy to follow.

## Review rubric

Use the [course teaching quality scale](../course-generation-quality-acceptance.md) for each dimension. Score 0 for missing or incorrect, 1 for major gaps, 2 for partial, 3 for usable at the target level, and 4 for strong. Cite evidence for each score with a slide ID plus sentence or time where available. Mark a dimension **unverified** when the available artifact or review environment cannot demonstrate it. Interactivity is reviewed in assignments and practical exercises, not scored as a lecture playback requirement. For a positive review at the intended maturity, resolve critical inaccuracies and missing required objectives, and reach at least 3 in each applicable dimension required at that maturity. A higher score elsewhere cannot compensate for a critical issue.

| Dimension | Evidence to review |
| --- | --- |
| Scientific and academic accuracy | Facts, terminology, units, calculations, and visual representations agree with inspected sources and match the learner level. Explain simplifications and model limits. Check consequential calculations, claims, and instrument endpoints explicitly. |
| Pedagogical effectiveness | A learner with the stated prerequisites can follow the sequence from objective through explanation, example, and application. Explain why each key step works, connect related concepts, and address likely misconceptions. |
| Visual quality | Labels, notation, and diagrams remain legible at normal viewing sizes. Hierarchy, whitespace, and styling guide attention. Changes remain visually continuous and the stage is clear of unnecessary controls or text. |
| Visual instructional value | Each major visual or motion demonstrates the idea currently being explained. Reveal complexity progressively, preserve object identity where it matters, and use the native tool when its actual state communicates the concept. |
| Narration and pacing | The spoken explanation is natural and advances the lesson. Listeners have time to read, predict, and work through difficult steps. Check that explanation and cues meet at the intended moment and that pauses, transitions, and technical pronunciation make sense. Review canonical script, spoken wording, captions, generated audio, and timing as separate representations. A script review can assess wording and planned rhythm. Audio and cue alignment require playback evidence; never infer timestamps from character counts or elapsed percentages. |
| Engagement | The lecture establishes a question or direction early, develops it through relevant examples, and maintains a sense of progress. Changes in composition and pauses support attention without adding overload or filler. |
| Standalone viewing quality | A first-time viewer can follow the entire intended explanation in order without manipulating embedded tools. The necessary observations, intermediate steps, and results appear in the presentation. |
| Practical and assignment interactivity | Where the learning objective requires learner action, assignments and practical exercises let learners vary meaningful inputs, inspect consequences, and demonstrate mastery. Evaluate only interactions the current activity actually supports. This is not a lecture playback quality requirement. |

## Maturity levels

Maturity describes the experience demonstrated by a reviewed revision. These levels guide development and scope. A lecture can earn high marks at its intended level with a simple visual method, and motion is useful only when it improves the lesson.

| Level | Milestone | Evidence |
| --- | --- | --- |
| 1 | Academically accurate static slides | Reviewed claims and readable rendered slides. |
| 2 | Coherent lecture with an effective instructional transcript | Complete explanation and worked reasoning, reviewed in slide sequence. |
| 3 | Purposeful diagrams, examples, and native demonstrations | The rendered visual or tool state materially advances a learning objective. |
| 4 | Synchronized animations and meaningful transitions | Observed visual changes align with the intended spoken or paced explanation. |
| 5 | Natural narration, polished pacing, and cohesive visual instruction | Full narrated playback reviewed at normal speed, including transitions and difficult passages. |
| 6 | Publication-quality standalone educational video | Independent review of an actual linear video render with verified content, audio, accessibility, and permitted media. |
| 7 | Exceptional, distinctive instruction comparable to leading educational content | Independent viewers and subject reviewers find original, memorable instruction with learning value comparable to the relevant references. |

## Authoring and evaluation workflow

1. **Plan the explanation.** Record the target audience, prerequisites, outcomes, and intended maturity. Outline what the viewer should see, hear, and understand for each scene. Introduce new information when it becomes useful. For a worked example show the setup, choices and intermediate reasoning, then interpret or check the result.
2. **Author and inspect.** Use the [presentation generation skill](../../skills/presentation-generation/SKILL.md). Validate the native document, verify scientific claims and states, and open the rendered lecture at learner size. Play the entire progression with interaction untouched. If narration is unavailable, use the script and actual scene cues to walk the sequence and record that audio quality and timing remain unverified. Then separately exercise planned interactions in context.
3. **Record evidence and revise.** Capture artifact ID and revision, target objectives and maturity, review conditions, observed level, dimension scores, and specific findings with slide/sentence or time references. Flag text overload, decorative or stale visuals, abrupt transitions, awkward delivery, missing conceptual steps, and repeated layouts where they make learning harder. Distinguish a defect an author can fix from a limitation in a native tool, rendering, alignment, or playback. Record recurring platform limitations in the owning development backlog with a reproducible scene.
4. **Verify the revision.** Review the affected scenes in order again after repair. Record structural validation, playback inspection, subject review, and learner feedback as distinct evidence. Task completion, generated word count, slide count, and a passing automated test do not confer a maturity rating. Use independent review before claiming publication-quality linear viewing. Retain unresolved issues alongside the result.

## Reference lecture benchmarks

Start with three existing chemistry artifacts as candidates. Their existing production evidence is a baseline, and their maturity is pending rubric review. Choose and pin the reviewed artifact revision for each benchmark.

| Candidate | Instructional behavior to benchmark | Evidence to retain |
| --- | --- | --- |
| [Average atomic mass](../v1-priorities.md#multimedia-lecture-checkpoint--2026-12-04) | Build intuition for isotope weighting and complete a calculation with interpretation and a reasonableness check. | A linear run showing how the isotope display supports the calculation, plus the key worked-example scene. |
| [Electronic Structure and Periodicity](general-chemistry-i-outline.md#supervised-production-result--2026-12-06) | Sequence orbital rules and periodic reasoning with Atom Studio and a progressively drawn Blackboard example. | The complete script and rendered orbital sequence, with scientific review of representations and narration or cue timing if available. |
| [Limiting Reactants and Theoretical Yield](../independent-artifact-authoring.md) | Connect a practical worked calculation to limiting and excess reactants, units, and yield. | The source-backed worked sequence and a separately reviewed reaction demonstration when supported. |

Keep the before and after render or recording where storage and permissions allow. Compare the same objectives and scenes when generation, authoring interfaces, tools, animation, narration, or playback changes. Report which improvements reflect author revision and which reflect a reusable platform capability. Extend benchmark coverage after these references are useful for regression review.

### Recorded platform review: CHEM 1210 Electronic Structure and Periodicity

- **Artifact:** `chem1210-electronic-structure-periodicity-v1`, revision 1, locally rendered in the responsive course player on Chromium desktop and mobile Chrome. Captures: [`benchmark-electronic-structure-atom-chromium.png`](fixtures/benchmark-electronic-structure-atom-chromium.png), [`benchmark-electronic-structure-atom-mobile-chrome.png`](fixtures/benchmark-electronic-structure-atom-mobile-chrome.png), [`benchmark-electronic-structure-blackboard-chromium.png`](fixtures/benchmark-electronic-structure-blackboard-chromium.png), and [`benchmark-electronic-structure-blackboard-mobile-chrome.png`](fixtures/benchmark-electronic-structure-blackboard-mobile-chrome.png).
- **Platform evidence:** slide 7 renders the carbon Atom Studio state; slides 16–17 retain the same Atom Studio and Blackboard iframe lineages while navigating; slide 17 progressively reveals the three phosphorus 3p orbital boxes. The embedded Blackboard proportions are now measured after mount and on browser resize so its authored 1280×820 canvas is visible in the responsive course stage.
- **Content correction:** the notes from the carbon/oxygen comparison through the retrieval sequence are aligned with their visible scenes. The phosphorus Atom Studio states on slides 16–17 represent neutral phosphorus-31: 15 protons, 16 neutrons, 15 electrons, and `1s² 2s² 2p⁶ 3s² 3p³`. Their static equations and Blackboard 3p diagram agree with this state.
- **Review limits:** these checks establish scene-to-document consistency for the reviewed states, not a full independent chemistry subject review. Audio timing, learner feedback, and publication maturity were not assessed in this platform implementation. No model run was used; all captures are deterministic fixtures.
- **Result:** this is regression evidence for renderer, embed sizing, and authored-state reconstruction. It does not confer a course maturity level or certify the lecture's standalone instructional quality.

## Capability and roadmap boundary

Current Slideshow supports independent revisions, notes and structured sentences, validated native document-state cues, captions, browser speech, and locally cached narration where configured. Structured sentences can carry separate spoken and caption wording while preserving canonical notes. Cached narration does not have a verified sentence timing map, and learner playback must not imply word-level sync where it is unavailable. Production-time published audio, authoritative sentence/scene timing, media-clock playback across mixed content, and native lecture-to-video export remain roadmap work.

The same authored lecture should eventually serve passive course playback, standalone viewing, live classroom presentation, rendered video, and short clips. Start export work after reviewed reference lectures show genuine linear teaching value. Reuse native rendering and playback with a deterministic timeline, frame-accurate state reconstruction and animation seeking, synchronized narration, fixed-resolution output with clean controls-free composition, subtitle and chapter export, and media provenance and redistribution checks. Track export and richer rendered lecture evaluation in the [development roadmap](../v1-priorities.md#lecture-quality-roadmap).
