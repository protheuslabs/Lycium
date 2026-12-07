import type { LyciumCourseData,LyciumCourseLifecycleStatus,LyciumCourseQualityReport } from "./courseTypes";

export type LyciumAgentModelRecord = {
  id: string;
  label?: string | null;
  warning?: string | null;
  error?: string | null;
  disabled?: boolean;
};

export type LyciumAgentProviderContract = {
  provider_kind: "cloud" | "local" | "agent_runtime";
  credential_kind: "api_key" | "local_endpoint" | "local_runtime";
  generation_adapter: string;
  requires_verified_connection: boolean;
  supports_model_list: boolean;
  supports_json_mode: boolean;
  supports_streaming: boolean;
  supports_tool_use: boolean;
  supports_usage_metadata: boolean;
  model_source: "provider_api" | "static_default" | "runtime_bridge";
  capabilities?: Record<string, unknown>;
};

export type LyciumAgentProviderRecord = {
  id: string;
  label: string;
  default_model?: string | null;
  recommended_model?: string | null;
  minimum_recommended_parameters_billion?: number | null;
  model_recommendation_note?: string | null;
  model_fetch_supported?: boolean;
  generation_adapter?: string;
  local_provider?: boolean;
  credential_label?: string;
  credential_placeholder?: string;
  credential_default?: string;
  local_endpoint_candidates?: string[];
  credential_kind?: "api_key" | "local_endpoint" | "local_runtime";
  contract?: LyciumAgentProviderContract | null;
  models?: LyciumAgentModelRecord[];
  models_fetched_at?: string | null;
  model_discovery_status?: "not_checked" | "requires_credential" | "available" | "partial" | "error" | "unsupported";
  model_discovery_error?: string | null;
};

export type LyciumAgentKeyRecord = {
  id: string;
  provider_id: string;
  provider_label: string;
  key_preview: string;
  model?: string | null;
  models?: LyciumAgentModelRecord[];
  models_fetched_at?: string | null;
  connection_status?: "verified" | "unverified";
  connection_message?: string | null;
  last_verified_at?: string | null;
  last_error?: string | null;
  is_active: boolean;
  generation_adapter?: string | null;
  local_provider?: boolean;
  credential_label?: string;
  credential_kind?: "api_key" | "local_endpoint" | "local_runtime";
  contract?: LyciumAgentProviderContract | null;
  model_capability?: {
    recommended_model?: string | null;
    minimum_recommended_parameters_billion?: number | null;
    estimated_parameters_billion?: number | null;
    is_recommended_model?: boolean;
    meets_recommended_floor?: boolean;
    warning?: string | null;
    [key: string]: unknown;
  };
};

export type LyciumThemeMode = "light" | "auto" | "dark";

export type LyciumLocalSettings = {
  agent_keys?: LyciumAgentKeyRecord[];
};

export type LyciumGeneratedCourseRecord = {
  id: string | number;
  title: string;
  structure: LyciumCourseData;
  status?: LyciumCourseLifecycleStatus;
  generation_trace?: Record<string, unknown>;
  qualityReport?: LyciumCourseQualityReport;
};

export type LyciumCourseGenerationRequest = {
  prompt: string;
  learner_id?: number;
  language?: string;
  level?: string;
  model?: string;
  source_policy?: string;
  free_only?: boolean;
  trust_min?: number;
  category?: string;
  department?: string;
  desired_module_count?: number;
  expected_duration_minutes?: number | null;
  credits?: number | null;
  credit_system?: string | null;
  curriculum_context?: Record<string, unknown> | null;
  max_stage_timeout_seconds?: number;
  source_urls?: string[];
  input_artifacts?: Record<string, unknown>[];
};

export type LyciumGenerationInputFilePayload = {
  filename: string;
  mimeType?: string;
  base64?: string;
  text?: string;
};

export type LyciumGenerationInputArtifactReadResponse = {
  contractVersion: string;
  provider: string;
  replaceableBy?: string | null;
  artifactCount: number;
  extractedArtifactCount: number;
  artifacts: Record<string, unknown>[];
  extractionRun?: Record<string, unknown> | null;
  normalizedDocuments?: Record<string, unknown>[];
  sourceRegistrationCandidates?: Record<string, unknown>[];
};

export type LyciumCourseGenerationExperiment = {
  accepted: boolean;
  course: LyciumCourseData;
  quality_report: LyciumCourseQualityReport;
  trace: Record<string, unknown>;
};

export type LyciumCourseGenerationJobStatus = "queued" | "running" | "validating" | "ready" | "failed";

export type LyciumCourseGenerationJob = {
  id: string;
  status: LyciumCourseGenerationJobStatus;
  request: LyciumCourseGenerationRequest;
  progress?: number;
  current_stage?: string | null;
  message?: string | null;
  workflow_status?: Record<string, unknown> | null;
  working_title?: string | null;
  course?: LyciumCourseData | null;
  quality_report?: LyciumCourseQualityReport | null;
  trace?: Record<string, unknown>;
  course_snapshot?: (Omit<LyciumGeneratedCourseRecord, "structure"> & Partial<Pick<LyciumGeneratedCourseRecord, "structure">> & { version?: number }) | null;
  error?: string | null;
  user_error?: string | null;
  courseKey?: string;
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
};

export type LyciumValidationReport = {
  valid: boolean;
  errors: string[];
  warnings?: string[];
};
