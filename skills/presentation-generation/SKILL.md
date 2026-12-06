# Presentation Generation

Create a valid, independent Lycium Slideshow V1 document (`version: 1`) with the existing Slideshow model and renderer. A course ID is optional context, never a requirement. Return a JSON document, not a course section.

## Authoring

- Teach the supplied measurable objectives at the stated audience and level. Choose a coherent sequence and use a concise review deck or a more complete teaching deck according to the requested purpose; do not impose slide or word quotas.
- When an instructional duration is supplied, use the accompanying narration proportion and speaking-rate range as a planning signal. Leave time for demonstrations and learner activity; explain meaningful deviations without padding. The allocator uses 70% narration and 110–150 words/minute by default unless the request specifies otherwise.
- For long lectures, use a response budget sized to the supplied duration and create successive coherent authoring passes when one response cannot preserve a complete document. Do not truncate a lecture or reduce its instruction to fit an arbitrary slide count.
- When `source_context.librarySections` supplies stable publication, edition, and content-node IDs, treat retrieved section passages as the authoritative source context. Preserve their passage/page citations and licensing; do not invent missing sections.
- Each slide has a distinct instructional purpose. Visible objects should be readable and complement substantive `notes`; notes explain reasoning, terms, examples, misconceptions, and connections rather than repeat the slide or act as captions.
- Ground claims in supplied `source_context` and `library_evidence`. Preserve the exact citation identifiers/locations in the returned artifact source references; never invent citations, URLs, data, or licensing permissions.
- Use supported Blackboard-backed objects and only registered application IDs/configurations. Every object needs a unique `id`, `instanceId`, and `lineageId`; finite `x`, `y`, `width`, `height`, `rotation`, and `layer`; a supported `type`; and the complete `style` object (`stroke`, `fill`, `strokeWidth`, `opacity`, `dash`, `fontSize`, `fontWeight`, `fontFamily`, `textAlign`). Text objects also need `text`; equations need `latex`. For domain-specific scientific figures, prefer a validated native instrument document or application when supported; retain its structured source document. Do not invent tools or embed executable code.
- Use a clean static capture when interaction adds no learning value and an interactive application only when it does. Respect the supplied interaction and assistance permissions.

## Validation

The document must include `version`, `id`, `title`, `theme`, `slides`, and `assets`. Supported themes are `scientific-blue`, `midnight`, and `paper`; supported layouts are `title`, `title-content`, `two-column`, and `blank`. Use unique slide, object, and instance IDs and renderer-supported object types. Course-association metadata may be omitted for standalone work. Do not claim audio narration, animation, or grading features that the renderer does not support.

Return one JSON object only. The document remains a reviewable draft until an author saves and publishes an immutable revision.
