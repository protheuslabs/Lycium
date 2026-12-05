-- Draft bodies are private and available only to authenticated owners.
revoke select on public.lycium_educational_artifact_drafts from anon, public;
