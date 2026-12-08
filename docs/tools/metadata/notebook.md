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
