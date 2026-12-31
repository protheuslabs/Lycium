---
tool: notebook
name: "Notebook"
classification: utility
subject: "Study & Teaching"
route: /utilities/notebook
priority: flagship-candidate
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-07
---

# Notebook

## External references

- [Cornell Note Taking System — Cornell Learning Strategies Center](https://lsc.cornell.edu/how-to-study/taking-notes/cornell-note-taking-system/) — Reference for Cornell note structure and review prompts.
- [Studying with the Feynman Technique — Western University Learning](https://learning.uwo.ca/pdfs/FeynmanTechnique.pdf) — Reference for explaining a concept simply and revisiting gaps in understanding.

- [OneNote](https://support.microsoft.com/en-us/onenote/organize-your-notes) — **competitive; reviewed 2026-12-27.** Notebook/section/page organization; add predictable section navigation and preserve page-local edits.
- [Notion](https://www.notion.com/help/wikis-and-verified-pages) — **workflow; reviewed 2026-12-27.** Page-based knowledge organization; investigate note status and source context without adopting team verification.
- [Obsidian notes](https://obsidian.md/help/create-note) — **workflow; reviewed 2026-12-27.** Local Markdown notes with titles, links and heading formatting; keep capture simple and retain portable text.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Existing capability audit

- Course Reader already stores one browser-local text note per course section through the shared data-access repository.
- No notebook library or separate note application exists in the registry.
- The Notebook discovers and edits the existing lesson-note records directly. It adds metadata to their existing keys rather than copying lesson text to a new database.

## Product scope

One local Notebook for course-linked lesson notes and personal notes. Notes can use Markdown, Cornell, outline, active recall, or Feynman formats. Format selection supplies guidance while the text remains freely editable; no account or network service is required.

## Constraints

- Preserve existing lesson-note values and storage keys.
- Keep saved notes on the current device; no cross-device synchronization is implied.
- Keep flashcards as the spaced-repetition system; the Notebook does not create a competing review scheduler.

## Acceptance evidence

- Deterministic browser-storage coverage for note keys and metadata.
- Browser verification for discovering/editing a course note, creating a personal note, format metadata, reload persistence, Quick Tools discovery, responsive layout, and light/dark themes.

## Improvement history

Implemented and reviewed on 2026-12-07. Playwright passed four desktop/mobile cases for Course Reader note discovery and title metadata, editing shared lesson notes, personal-note creation, format and selection persistence, Quick Tools, responsive layout, and light/dark themes. Screenshots were inspected at desktop and mobile widths. Eight focused utility/storage model tests pass; TypeScript and registry metadata parity verify (72 tools). Browser-local storage remains device-specific; format choice guides note structure without transforming or parsing saved text.

2026-12-08: Expanded the utility into a full-width page-navigation and editing workspace. Added Tiptap rich text editing for headings, lists, tables, checklists, quotations, and editable MathLive inline equations serialized as portable `$...$` notation while saving through the existing Markdown lesson-note keys. Added selected-text or manual creation of editable cards in the existing browser-local Flashcards library. TypeScript and registry metadata validation passed. Live browser review covered the desktop workspace, mobile fit, heading formatting, equation rendering and Markdown reload round-trip, returning to the saved note, and viewing the prompt and answer in Flashcards study mode. The focused Playwright suite was updated but could not start its configured server because the sandbox returned `listen EPERM` for `127.0.0.1:5001`; it is not counted as a pass. Tiptap’s Markdown extension is documented as beta; complex table and task-list round-trips still need focused automated coverage.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Full workspace layout — Introduce a notebook/page navigation sidebar and a spacious editor rather than presenting notes as an extended utility form.
- [x] Rich text editing — Support headings, lists, tables, quotations, inline equations and checkboxes through an established editor library. Preserve existing note formats.
- [x] Note-to-flashcard workflow — Allow users to select passages or manually identified concepts and create editable flashcards directly from their notes.

## 2026-12-31 portable note workflow

Existing OneNote and Notion page-workflow references motivate predictable title editing and accessible portable notes. Clearing the title repopulated the fallback during editing, interfering with replacement; keep a transient empty draft and retain the last valid persisted name until a nonblank update. Offer Markdown export for the current note, taking the saved text rather than a DOM reconstruction and creating a Unicode-safe filename. Candidate acceptance: edit the title through an intermediate blank, type content, export actual UTF-8 Markdown and reopen the same saved note. Browser regression: `e2e/dec31-focus.spec.ts`; verification pending. Existing Tiptap/Markdown and browser download infrastructure reused; no additional external code/dependency or maturity changes. Remaining gap: bulk export and independently verified complex document round trips.
