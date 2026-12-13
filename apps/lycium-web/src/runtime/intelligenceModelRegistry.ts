/**
 * Reproducible model evaluation records. This is metadata only: a candidate is
 * never downloaded or executed unless a separate, reviewed runtime is added.
 */
export type IntelligenceModelCapability = "inline-code-completion";
export type IntelligenceModelEvaluationStatus = "candidate" | "rejected" | "blocked";

export interface IntelligenceModelEvaluation {
  id: string;
  name: string;
  upstreamRepository: string;
  revision: string;
  license: string;
  parameterCount: number;
  artifactFormat: string;
  measuredArtifactBytes?: number;
  capabilities: IntelligenceModelCapability[];
  inferenceBackends: string[];
  status: IntelligenceModelEvaluationStatus;
  evaluationSummary: string;
  evidenceUrl: string;
}

export const INTELLIGENCE_MODEL_REGISTRY: readonly IntelligenceModelEvaluation[] = [
  {
    id: "mossez-coder-100m",
    name: "Mossez-100M-Coder-Base",
    upstreamRepository: "mossez-systems/Mossez-100M-Coder-Base",
    revision: "3e8fae67e4a2d27276127f958c71c3865f67bd7e",
    license: "Apache-2.0",
    parameterCount: 100_098_048,
    artifactFormat: "FP32 Safetensors; no browser ONNX export at reviewed revision",
    measuredArtifactBytes: 403_701_760,
    capabilities: ["inline-code-completion"],
    inferenceBackends: ["PyTorch CPU smoke evaluation"],
    status: "rejected",
    evaluationSummary: "Correct FIM format, but CPU suggestions were not useful in JS/TS/HTML smoke prompts; a JS prompt produced whitespace. The 385 MiB model snapshot has no Transformers.js-compatible ONNX weights. Experimental model card also cautions that it is not production-ready.",
    evidenceUrl: "https://huggingface.co/mossez-systems/Mossez-100M-Coder-Base",
  },
  {
    id: "wisp-coder-110m",
    name: "Wisp Coder 110M",
    upstreamRepository: "philipjohnbasile/wisp-coder-110m",
    revision: "186479fd8c1eb767e0d886014fb78b3426dc509a",
    license: "Other; upstream card cites training-source terms that require review",
    parameterCount: 100_700_000,
    artifactFormat: "BF16 Safetensors; no browser ONNX export at reviewed revision",
    measuredArtifactBytes: 201_377_177,
    capabilities: ["inline-code-completion"],
    inferenceBackends: ["PyTorch CPU smoke evaluation"],
    status: "blocked",
    evaluationSummary: "Native FIM support, but sampled JS/Python/HTML completions were malformed or irrelevant; measured CPU peak RSS was 763,527,168 bytes. Training-data licensing/provenance is not cleared for redistribution, and no browser ONNX weights were available.",
    evidenceUrl: "https://huggingface.co/philipjohnbasile/wisp-coder-110m",
  },
  {
    id: "tiny-starcoder-py-164m",
    name: "TinyStarCoderPy",
    upstreamRepository: "bigcode/tiny_starcoder_py; Transformers.js export: Xenova/tiny_starcoder_py",
    revision: "Xenova export d59d8c1; upstream review 2026-12-13",
    license: "BigCode OpenRAIL-M v1; use-based restrictions apply",
    parameterCount: 164_000_000,
    artifactFormat: "Quantized ONNX export; largest decoder artifact listed at 286 MB",
    capabilities: ["inline-code-completion"],
    inferenceBackends: ["Transformers.js / ONNX Runtime Web advertised by export"],
    status: "rejected",
    evaluationSummary: "A modest size increase, but trained specifically on Python, carries use-based restrictions, has a large browser artifact, and its upstream card recommends much larger models for pure code completion. Not a good default for this web-focused editor; not locally benchmarked.",
    evidenceUrl: "https://huggingface.co/Xenova/tiny_starcoder_py",
  },
] as const;

export function listIntelligenceModels(capability?: IntelligenceModelCapability): readonly IntelligenceModelEvaluation[] {
  return capability
    ? INTELLIGENCE_MODEL_REGISTRY.filter((model) => model.capabilities.includes(capability))
    : INTELLIGENCE_MODEL_REGISTRY;
}
