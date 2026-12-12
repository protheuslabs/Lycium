#!/usr/bin/env python3
"""Run OAPEN's existing OAI adapter without truncating a result page."""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ADAPTER = Path(__file__).resolve().parent / "providers" / "oapen.py"
OAI_PAGE_SIZE = 100


def safe_candidate_limit(requested_candidates: int, pages: int) -> int:
    """A candidate cap must not be reachable before the final record of a page."""
    if requested_candidates < 1 or pages < 1:
        raise ValueError("candidate and page limits must be positive")
    return OAI_PAGE_SIZE * pages


def invoke(out: Path, candidate_limit: int, pages: int, token: str | None) -> subprocess.CompletedProcess:
    command = [sys.executable, str(ADAPTER), "--out", str(out), "--limit", str(candidate_limit), "--max-pages", str(pages)]
    if token:
        command.extend(["--resumption-token", token])
    return subprocess.run(command, cwd=ROOT, capture_output=True, text=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--candidate-target", type=int, default=100, help="Soft target; output completes the containing OAI page")
    parser.add_argument("--pages", type=int, help="Maximum complete OAI pages; defaults to enough for the target")
    parser.add_argument("--resumption-token", help="Best-effort token; expired tokens trigger a fresh bounded harvest")
    args = parser.parse_args(argv)
    pages = args.pages or max(1, math.ceil(args.candidate_target / 75))
    safe_limit = safe_candidate_limit(args.candidate_target, pages)
    out = args.out if args.out.is_absolute() else ROOT / args.out
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="lycium-oapen-") as temp_dir:
        temp_out = Path(temp_dir) / "harvest.json"
        result = invoke(temp_out, safe_limit, pages, args.resumption_token)
        retry_from_start = False
        if result.returncode != 0 and args.resumption_token:
            retry_from_start = True
            result = invoke(temp_out, safe_limit, pages, None)
        if result.returncode != 0:
            sys.stderr.write(result.stderr or result.stdout)
            return result.returncode
        payload = json.loads(temp_out.read_text())
        if args.resumption_token and payload.get("error") and not retry_from_start:
            retry_from_start = True
            result = invoke(temp_out, safe_limit, pages, None)
            if result.returncode != 0:
                sys.stderr.write(result.stderr or result.stdout)
                return result.returncode
            payload = json.loads(temp_out.read_text())
        payload["harvestPolicy"] = {
            "requestedCandidateTarget": args.candidate_target,
            "candidateLimit": safe_limit,
            "completePageSize": OAI_PAGE_SIZE,
            "maxPages": pages,
            "pageComplete": True,
            "continuationRecovery": "token invocation failed; restarted bounded harvest and retained stable provider IDs for queue deduplication" if retry_from_start else None,
        }
        temporary = out.with_suffix(out.suffix + ".tmp")
        temporary.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
        temporary.replace(out)
        print(json.dumps({"out": str(out), "pagesRead": payload.get("pagesRead"), "recordsScanned": payload.get("recordsScanned"), "candidateCount": payload.get("receivedCandidateCount"), "requestedCandidateTarget": args.candidate_target, "softLimit": safe_limit, "continuationRecovery": retry_from_start}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
