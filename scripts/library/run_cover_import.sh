#!/usr/bin/env bash
set -euo pipefail

operation="${1:-}"
manifest_input="${2:-}"
publication_id="${3:-}"

if [[ "$operation" != "validate" && "$operation" != "apply" ]]; then
  echo "Usage: run_cover_import.sh <validate|apply> <manifest-path> <publication-id>" >&2
  exit 2
fi
if [[ ! "$publication_id" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]]; then
  echo "A valid publication ID is required." >&2
  exit 2
fi

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd -- "$script_dir/../.." && pwd)"
source_config_dir="$repo_root/scripts/library/source-configs"
if [[ ! -f "$manifest_input" ]]; then
  echo "Cover manifest does not exist." >&2
  exit 2
fi
manifest_path="$(realpath "$manifest_input")"
case "$manifest_path" in
  "$source_config_dir"/*.json) ;;
  *) echo "Cover manifest must resolve inside scripts/library/source-configs." >&2; exit 2 ;;
esac

args=("$repo_root/scripts/library/import_to_supabase.mjs"
  --manifest "$manifest_path"
  --data-root "$repo_root"
  --publication "$publication_id"
  --covers-only)
if [[ "$operation" == "apply" ]]; then
  args+=(--apply)
fi
exec node "${args[@]}"
