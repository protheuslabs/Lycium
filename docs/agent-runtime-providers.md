# Local agent runtime providers

> Future integration notes, not an active dependency or release requirement. Lycium currently runs independently; do not implement InfRing integration without a concrete consumer and milestone.

Lycium can use local agent runtimes such as Claude Code or Codex through a local bridge rather than treating them as normal API-key LLM providers. InfRing-hosted runtime support is only a future possibility.

The provider settings UI can store a local bridge command for these runtimes. The command is expected to implement the Lycium agent-runtime bridge protocol:

- Probe request: read a JSON object with `type: "lycium-agent-runtime-probe-v1"` from stdin and write a JSON object to stdout.
- Generation request: read a JSON object with `type: "lycium-agent-runtime-generate-v1"` from stdin and write a JSON object containing generated text to stdout.
- Response shape: return either an OpenAI-style `choices[0].message.content`, a top-level `content`, `text`, `response`, or `output` string.
- Failure behavior: return non-zero or `{ "ok": false, "error": "..." }` so Lycium can fail closed and display a clear connection error.

This keeps Lycium independent from any single CLI surface. A small wrapper can route requests to a supported local agent account while preserving the same Lycium course-generation contract.

Lycium ships a default bridge at `services/lycium-api/scripts/agent_runtime_bridge.py`. When the local API lists providers, it autofills Claude Code and Codex with an absolute command such as:

```bash
python3 /path/to/Lyceum/services/lycium-api/scripts/agent_runtime_bridge.py --runtime codex
```

The bridge auto-detects `codex` or `claude` on `PATH`. Users can override detection with `LYCIUM_CODEX_COMMAND` or `LYCIUM_CLAUDE_COMMAND`.

The local bridge is the supported implementation today. A future host may provide an adapter, but that is optional and must not become a Lycium runtime dependency.
