import { apiRequest } from "@/services/jigsaw-service";

export type Criterion = { id: string; label: string; question: string; essential: boolean; weight: number };
export type Vacancy = {
  uid?: string; title: string; description: string; zoho_job_id: string; phone_uid: string | null;
  criteria: Criterion[]; cv_weight: number; amber_from: number; green_from: number;
};
export type Overview = {
  ai_ready: boolean; can_manage: boolean; private_mode: boolean; credits: number;
  zoho_connected: boolean; zoho_region: string | null; zoho_trigger_ready: boolean; organization_uid: string | null;
  phones: { uid: string; number: string; label: string }[]; vacancies: Vacancy[];
  fixture: { title: string; description: string; criteria: Criterion[]; name: string; cv: string };
};
export type Mode = "practice" | "test_call" | "zoho";
export type Script = "strong" | "discrepancy";
export type Attempt = {
  uid: string; candidate_name: string; application_id: string; vacancy_title: string; mode: Mode; mode_label: string;
  state: string; state_label: string; writeback: string; writeback_label: string; created_at: string; score: number | null;
  script: Script | null;
};
export type Question = {
  number: number; question: string; kind: string; interrupted?: boolean;
  answers: { text: string; audio_ms: number | null; recording_ms: number | null }[];
};
export type Evidence = {
  criterion_id: string; label: string; weight: number; essential: boolean;
  cv_score: number; call_score: number; cv_quote: string; answer_quote: string; question_number: number | null;
  recording_ms: number | null; reason: string; flags: string[];
};
export type AssessmentResult = {
  cv_match: number; call_assessment: number; overall: number; amber_from: number; green_from: number;
  summary: string; criteria: Evidence[];
};
export type AttemptDetail = Attempt & {
  questions: Question[]; result: AssessmentResult | null; response_ms: number[]; message: string;
  recording_ready: boolean; can_retry_scoring: boolean; can_recheck_zoho: boolean;
};

export function screening<T>(path = "", method = "GET", data?: unknown) {
  return apiRequest<T>(`/conversational-screening/${path}`, { method, body: data === undefined ? undefined : JSON.stringify(data) });
}
