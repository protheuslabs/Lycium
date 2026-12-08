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
