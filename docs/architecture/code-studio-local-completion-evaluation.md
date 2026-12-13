# Browser-local Code Studio completion model registry

Reviewed 2026-12-13. This registry records actual candidates tested for Code Studio's local inline completion requirement. It is intentionally an evaluation record, not an inference service: none of the candidates passed both the usefulness and browser-delivery gates, so Code Studio does not download or run a model.

The machine smoke runs used CPU PyTorch (`transformers==4.53.3`, `torch==2.10.0`) with short JS, Python and HTML FIM prompts. Timings are single local runs and are not portable benchmarks.

| Model / immutable revision | License and source | Size / runtime | Observed result | Decision |
| --- | --- | --- | --- | --- |
| Mossez-100M-Coder-Base / `3e8fae67e4a2d27276127f958c71c3865f67bd7e` | Apache-2.0; [upstream model card](https://huggingface.co/mossez-systems/Mossez-100M-Coder-Base) | 100,098,048 parameters; local snapshot 385 MiB, FP32 Safetensors; no ONNX export at this revision | Native FIM template works. Local CPU smoke took 2.549 s for a 32-token attempt and used about 541 MiB maximum RSS; JS completion returned whitespace and other language outputs were not useful. | Rejected: quality and browser artifact gates fail. Model card calls it experimental and not production-ready. |
| Wisp Coder 110M / `186479fd8c1eb767e0d886014fb78b3426dc509a` | Upstream metadata is `other`; [model card](https://huggingface.co/philipjohnbasile/wisp-coder-110m) retains source-data terms requiring review | 100.7M parameters; `model.safetensors` 201,377,177 bytes; BF16; no ONNX export at this revision | Local CPU outputs were malformed or irrelevant across JS/Python/HTML prompts; sampled timings were 0.750 s / 0.549 s / 0.104 s respectively, with 763,527,168-byte maximum RSS. | Blocked: source-data terms are not cleared and outputs fail the usefulness gate. |
| TinyStarCoderPy / Xenova export `d59d8c1` | [BigCode model card](https://huggingface.co/bigcode/tiny_starcoder_py) states BigCode OpenRAIL-M v1 use-based restrictions | 164M parameters; quantized ONNX decoder listed at 286 MB; Python-only training; not locally benchmarked | [Transformers.js export](https://huggingface.co/Xenova/tiny_starcoder_py) exists, but is larger than the requested range and default model-card guidance says the small model is not its recommended pure-completion option. | Rejected as Code Studio default: size, language coverage, use restrictions, and no local output-quality evidence. |

## Shared registry

`apps/lycium-web/src/runtime/intelligenceModelRegistry.ts` is the small, UI-independent registry for candidate identities, immutable revisions, licenses, artifacts, runtimes, capabilities, decisions, and evidence. It does not infer or download rejected models. Tests in `intelligenceModelRegistry.test.ts` guard identity and required evidence fields.

## Implementation gate

Do not expose an enable/download control until a candidate has a licensed browser-compatible quantized artifact, reproducible JS/TS/HTML completion quality results, worker execution, cancellation/stale-result handling, and measured download, initialization, latency, throughput, and memory. Preserve explicit opt-in and local-only source handling. If no ~100M model meets those gates, report the measured limitation before evaluating a larger model.
