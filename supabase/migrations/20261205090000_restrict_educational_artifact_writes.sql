-- All mutable and append-only artifact writes must pass through the validated owner RPCs.
revoke insert, update on public.lycium_educational_artifacts from anon, authenticated, public;
revoke insert, update on public.lycium_educational_artifact_drafts from anon, authenticated, public;
revoke insert, update on public.lycium_educational_artifact_versions from anon, authenticated, public;

drop policy if exists lycium_educational_artifacts_owner_insert on public.lycium_educational_artifacts;
drop policy if exists lycium_educational_artifacts_owner_update on public.lycium_educational_artifacts;
drop policy if exists lycium_educational_artifact_drafts_owner_insert on public.lycium_educational_artifact_drafts;
drop policy if exists lycium_educational_artifact_drafts_owner_update on public.lycium_educational_artifact_drafts;
drop policy if exists lycium_educational_artifact_versions_owner_insert on public.lycium_educational_artifact_versions;
