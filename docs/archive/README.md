# Archived repository material

Archived documents and prototypes are historical references, not active requirements or development instructions. Recover archived Library-preview source and the complete pre-cleanup repository from Git tag [`archive/pre-repository-cleanup-2026-12-02`](https://github.com/protheuslabs/Lycium/tree/archive/pre-repository-cleanup-2026-12-02). The tag is an annotated snapshot of the repository before this cleanup; do not reset or force-push to it.

| Material | Previous location | Why archived | Recovery |
| --- | --- | --- | --- |
| 3D Library environment, route, tests, and exclusive texture assets | `apps/lycium-web/src/components/LibraryPreview/`, `apps/lycium-web/src/app/library-preview/`, `apps/lycium-web/e2e/library-preview.spec.ts`, `apps/lycium-web/src/assets/library-materials/`, `apps/lycium-web/public/library-materials/` | Isolated visual prototype, not part of the functional Library reader | Extract from the archive tag or the preserved design snapshots under `docs/design-snapshots/` |
| Library motion study and asset-credit notes | `docs/library-motion-study.md` and the Library-material section of `apps/lycium-web/src/assets/README.md` | Documents the retired prototype and its visual assets | [`library-preview-assets.md`](./library-preview-assets.md), the archive tag, and design-snapshot READMEs |
| Old V1/local-first todo lists and MVP slice | `docs/v1-vision-todo.md`, `docs/LYCIUM_LOCAL_FIRST_TODO.md`, `MVP_VERTICAL_SLICE.md` | Superseded by `docs/v1-priorities.md`; completed checklists remain useful history | `docs/archive/` |
| Full-course sample scaffold helper and empty wrapper exports | `apps/lycium-web/src/courseData/fullCourseScaffold.ts` and unused exports from `courseData/programs/index.ts` | No active imports; generated course behavior now lives in current authoring/generation workflows | Archive tag |
| Replit run configuration and empty accidental files | `.replit`, root `1,`, `apps/lycium-web/1,` | Replit task ports/commands no longer match the current pnpm development entry points; empty files served no purpose | Archive tag |

## Deliberately retained

- The 535 static Library files (about 32 MiB) remain active for static-mode reading, importer reproducibility, and historical citation resolution. Their seven editions across two publications are not safe to remove as duplicates.
- Docling and generic extraction adapters remain available for course/source evidence and optional Library enrichment. Original artifact ingestion does not depend on them.
- The InfRing-specific HTTP alias remains as deprecated compatibility code over the generic data-access adapters. Lycium does not require InfRing to run.
- `.replit` was retired from the active tree in this cleanup. Replit support can be restored from the archive tag if needed.
