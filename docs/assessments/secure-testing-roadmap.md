# Secure testing and assessment release roadmap

This roadmap records the current boundary between learner practice, realistic test simulation, and any future institutionally administered secure test. Policy metadata describes an administration; it is not evidence that the browser enforces the policy. The current SAT/ACT library is public, untimed practice and does not provide protected content, proctoring, identity checks, or official score estimates.

## Shipped foundations in this work

- Fixed question revisions are retained separately from the published bank. A retired revision stays available to interpret an earlier attempt while new forms use the current published revision.
- Choice options have stable per-revision IDs. Each form records its displayed order, and the attempt stores question revision, selected option ID, and display order. Old attempts without order metadata remain readable as canonical-index responses.
- Question selection prioritizes every unseen question before repeating seen questions, including when fewer than four unseen items remain.
- JSON Schema contracts define a versioned testing policy, a pinned assessment administration with optional environment-verification metadata, and an integrity observation record. An integrity event is an observation with a review state, not a misconduct finding.
- The versioned policy can express calculator, graphing, notes, external-resource, AI, Lycium application, reference-sheet, clipboard, and file-transfer permissions with explicit resource allowlists. It can also describe camera, microphone, screen-share, human-proctor, browser-observation, device, recording-notice, retention, and per-event response requirements.
- Self-study policy is constrained to untimed/free navigation, no identity verification, open educational resources, no required secure browser/fullscreen/camera/microphone/screen share/proctor, and no recording. These are schema guarantees; policy data does not activate browser telemetry, capture media, enforce access, or create a secure environment.
- Event records can distinguish browser, connection, camera, microphone, screen-share, navigation, clipboard, inactivity, and human observations, with duration, student-notice, and human-review fields. Policy actions distinguish recording, warning, correction request, proctor notification, pause, and human review. These contracts do not label a student as cheating or invalidate a result automatically.

The current bank contains 38 published fixed questions across 38 families, 39 retained revisions (one retired), zero validated generated instances, two stimuli, 32 legacy-unverified questions, six items awaiting editorial review, and zero editorial-approved items. It remains a four-question-per-section sampler, not a full-length exam release.

## Release stages

### 1. First complete learner release: one SAT and one ACT

The first release is one complete, nonadaptive Digital SAT simulation and one complete Enhanced ACT core simulation: 98 SAT questions across four timed modules (27/27 Reading and Writing, 22/22 Math) and 131 ACT questions across English, Mathematics, and Reading. The initial ACT release excludes optional Science and Writing. The first SAT form does not attempt College Board's adaptive routing.

The reviewed release target is 229 questions for these two forms, plus any reviewed procedural math families and validated generated instances used to add deterministic variety. These are initial release criteria, not a commitment to create a large question-bank inventory before launch. The former targets of 500 SAT and 750 ACT fixed questions remain longer-term inventory goals and must not block this first release.

- Complete independent solution and separate editorial review for every new fixed question, stimulus, and procedural family before publication. Do not copy official questions or claim licensing rights that have not been established.
- Build one shared learner exam flow configured by the existing SAT and ACT blueprints: section and module timers, question navigation and review flags, answer elimination, passage and question split views, numeric and multiple-choice answers, permitted calculator/reference tools, timeout submission, transitions and breaks, interrupted-attempt recovery, worked solutions, raw results, and skill breakdowns.
- Store the blueprint, form and question revisions, response state, stable option IDs/order, elapsed time, and review flags with each attempt. Retain access to historical revisions needed to review completed attempts.
- Report raw performance and descriptive skill accuracy only. Do not predict official SAT/ACT scores or present author-estimated difficulty as calibrated psychometrics.
- Publish one complete SAT and ACT form only when each has the full blueprint count and every published item has the required review disposition. Show the actual inventory and review state while that gate is unmet.

An owner-authorized early preview may use explicitly `legacy-unverified` questions before editorial review is complete. The player labels it as a preview, shows the unverified count, and reports raw practice only. The manifest tracks preview form availability separately from reviewed form capacity; a preview does not satisfy the reviewed release target.

Current blocker: the public bank has 38 fixed items, including a 14-question SAT Reading and Writing batch explicitly released as unverified at the product owner's direction; 32 published items are legacy-unverified, six await editorial review, and none are editorial-approved. The 76 procedural math families and additional authored batches remain candidates. The student-facing library remains samplers until the blueprint counts are filled; reviewed release remains gated on separate approval.

### 2. Expand and improve practice inventory

- After the first complete forms are usable, expand fixed-question inventory, procedural variety, stimuli, skill-targeted practice, and distinct exam forms. The longer-term 500 SAT / 750 ACT inventory goals belong here, not in the first-release gate.
- Add optional Enhanced ACT Science and Writing forms as separately labeled sections with their own content and review gates.
- Build additional full-length forms and evaluate transparent, deterministic SAT module-routing simulations. Label any routing as Lycium's approximation; do not reproduce or imply access to proprietary routing or scoring.
- Collect evidence before considering item-response models, calibrated difficulty, or official-score estimates.
- Add a release report showing published items, retired revisions, duplicate and rejection dispositions, review status, section coverage, family count, and generated-instance validation evidence.

### 3. Practice-player reliability

- Keep ordinary practice unrestricted and separate from timed simulation.
- Preserve question revision, stable option IDs, displayed order, stimulus revision, form blueprint, timer state, and response state with each attempt.
- Add resilience for reload/resume, browser back/forward behavior, answer review, accommodation controls, and repeat exposure. Validate storage and account-sync migrations against legacy attempts.
- Use semantic selectors in browser tests (question ID, skill label, or accessible name) rather than depending on randomized answer positions.
- Recheck answer-key position balance only as a quality diagnostic; correctness must always be tied to option identity rather than presentation position.

### 3. Versioned administration and resource rules

- Persist an immutable administration snapshot that pins assessment ID/revision, policy ID/revision, condition label, time window, and authorized accommodation overrides.
- Define resources with explicit allow rules: calculator mode, scratch paper/notes, external websites, assistive technology, breaks, and navigation. Publish a learner-facing summary before an attempt begins.
- Keep authorized accommodations and assistive technology independent from integrity flags. A required tool or accommodation must not itself be treated as suspicious.
- Define policy migration and archival rules. Attempts must retain the exact administration/policy revision used at launch.
- Establish institution ownership, authorization, retention duration, deletion/export, appeal, and audit requirements before storing identity or integrity data server-side.

### 4. Simulation and integrity event quality

- If a timed simulation is introduced, clearly label it as practice. Add client-only visibility/fullscreen observations only after accessibility, browser compatibility, event loss, and false-positive review.
- Treat blur, focus, hidden-tab, and fullscreen events as limited observations. Page Visibility reports whether a document is visible; it does not establish intent. Fullscreen requires user activation and can be exited.
- Add event idempotency, sequence numbers, timestamps, source, policy reference, assessment impact, and a human review outcome before any event can affect a result.
- Do not make an automatic misconduct determination from a single browser signal. Provide user notice, correction/appeal, reviewer access control, and auditable resolution.
- Do not request camera, microphone, biometric, screen recording, or ambient device permissions for ordinary practice. Any future proctoring proposal requires a separate privacy, accessibility, security, and institutional authorization review.

### 5. Protected delivery and proctoring research gate

Before a secure institutional mode is scheduled, design and threat-model a protected delivery service: authenticated candidate authorization, server-pinned form version, short-lived launch, server-side attempt state, replay protection, content access controls, event ingestion, controlled review, retention and deletion, and operational recovery. Static public question data cannot satisfy secure item delivery.

Evaluate third-party secure browsers or institutional testing platforms against supported devices, licensing, accommodations, maintenance, offline behavior, configuration validation, server verification, and recovery experience. Safe Exam Browser's integration model expects server-side validation for a secure session; installing a client alone is not proof that the server accepted a trusted environment. Keep the adapter behind an explicit integration decision and do not create a custom kiosk/browser stack for theoretical uniformity.

## Future implementation backlog (not shipped)

The policy and event contracts above are preparation only. Each stage below needs separate implementation, privacy/security review, and acceptance evidence before Lycium may describe it as enforced.

### Stage 2 — Limited browser observations

- Add policy-scoped page visibility, focus, fullscreen, reload/navigation, inactivity, and connection observations only for a future simulation or institution mode that explicitly enables them.
- Run a capability check before launch. Explain browser limits and student correction steps. Record duration, source, sequence, policy, student notice, and human-review requirement.
- Treat events as technical context. Do not infer intent, automatically flag cheating, or promise prevention of tab switching or operating-system app use.

### Stage 3 — Protected examination delivery and institutional administration

- Build server-authoritative attempts with eligibility and enrollment checks, short-lived launches, pinned forms and policy revisions, authoritative timing and grading, protected answer keys, controlled result release, idempotent submission, replay protection, interruption recovery, and audit history.
- Keep protected item data out of static public assets and client bundles. Define controlled deletion, export, and operational recovery.
- Add organization ownership, instructor/author/proctor/reviewer roles, student groups, scheduling, access windows, attempt limits, accommodation management, policy templates, result-release rules, reports, and grade exports. Separate public discoverability from authorization.

### Stage 4 — Human-supervised remote sessions

- Implement explicit camera setup and preview, optional microphone and screen sharing, identity checks only when required, connection checks, proctor communication, permitted breaks, and recovery workflows.
- Build a role-restricted proctor workspace for assigned sessions, progress and time remaining, monitoring availability, event timelines, relevant accommodation information, messages, interventions, notes, incident documentation, and post-exam review.
- Audit significant proctor actions; require informed notice before recording, limit access, define retention/deletion, and provide human review and appeal. Webcam access remains off outside policies that require it.

### Stage 5 — Secure-browser integration

- Complete integration and licensing research for Safe Exam Browser and institutional testing platforms before choosing an adapter.
- Validate configured client state with a server-side session check. Document OS support, URL/application controls, clipboard and multi-monitor behavior, virtual-machine limits, offline behavior, accessibility, recovery, and institutional setup.
- Do not treat a desktop client installation or browser signal as proof of a trusted device.

### Stage 6 — AI-assisted administration and review

- Limit AI assistance to event-timeline summaries, organizing technical interruptions, identifying missing required monitoring intervals, human-review prioritization, and incident documentation.
- Exclude facial expression, gaze, body movement, emotion inference, and opaque suspicion scores as cheating evidence. AI cannot invalidate attempts or make adverse decisions; authorized human review and a student appeal path are required.

### Stage 7 — Verified results and competency evidence

- Distinguish guided practice, independent self-study, timed simulation, monitored browser, secure-browser, remote-proctored, in-person, and independently reviewed practical evidence.
- Record assessment and blueprint revisions, results, conditions, verifier, issuer, timestamp, renewal/expiry where relevant, signature, and revocation state. Research Open Badges and W3C Verifiable Credentials for portability.
- Integrate evidence with competency profiles while preserving coverage, difficulty, recency, repetition, independence, and verification method. Keep external sharing under learner control; do not imply accreditation or licensure without recognition.

### Cross-cutting privacy, security, and accessibility gate

Before storing identity, media, or integrity evidence, define notice/consent, purpose limitation, data minimization, encryption, role-based access, audit logs, retention, deletion, student access, incident response, accommodations, accessible alternatives, human review, appeals, and legal review for minors, educational records, biometrics, recordings, and international processing. Do not collect biometric data or continuous audio/video by default.

## External references for future design

- Current Digital SAT structure and tool rules: [Bluebook tools](https://bluebook.collegeboard.org/students/tools), [approved devices](https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices), and [device requirements](https://bluebook.collegeboard.org/technology/devices/requirements/overview).
- Current enhanced ACT sections: [ACT enhanced test FAQs](https://www.act.org/content/act/en/products-and-services/the-act-educator/the-act-test/enhancements-k12/faqs.html) and [section structure](https://www.act.org/content/act/en/products-and-services/the-act/test-preparation/act-exam-sections-and-structure.html).
- Browser observation limits: [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API), [visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event), and [Fullscreen API guide](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API/Guide).
- Secure-browser integration research: [Safe Exam Browser integration](https://www.safeexambrowser.org/developer/seb-integration.html) and [overview](https://safeexambrowser.org/about_overview_en.html).
- Content interoperability: [1EdTech QTI](https://www.1edtech.org/standards/qti). Treat QTI as a potential import/export adapter, not a reason to replace Lycium's internal content model before an integration requires it.

## Exit criteria for a future first release

The current repository assembles one timed nonadaptive Digital SAT preview and one timed Enhanced ACT core preview from the published bank. They use 242 fixed questions (170 with independent-agent and AI-editorial review, 66 legacy-unverified, six awaiting editorial review) and have zero human-editorial-approved items. Desktop Chromium acceptance for the complete SAT and ACT core timer flows has passed; the SAT scenario also verifies answer, flag, navigation, refresh recovery, break, report, review, and targeted practice. Full mobile review, static production build, and deployment still need verification before a production release can be claimed. Continue human review of all 229 form slots. Optional ACT Science/Writing, SAT adaptivity, official score estimates, empirical calibration, and secure/proctored testing remain separate work with separate acceptance evidence. Publish actual counts and review dispositions; never represent roadmap targets or current preview availability as editorial or psychometric approval.
