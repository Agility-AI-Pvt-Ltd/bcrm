import { apiFetch } from "./api";
import type { AiCallbackView } from "./inbox";

/**
 * The enquiry callback: when someone messages on WhatsApp, the AI replies, and
 * they go quiet, the AI phones them after `delay_minutes`, asks budget / BHK /
 * locality / move-in, and the details follow on WhatsApp.
 */
export type AiCallbackSettings = {
  enabled: boolean;
  delay_minutes: number;
  min_delay_minutes: number;
  max_delay_minutes: number;
  /**
   * Whether BCRM has allowed this account to use AI calling at all. False means
   * the switch above cannot be turned on — and if it was already on, it has
   * stopped taking effect. `enabled` is still reported as stored, so being
   * allowed again restores the setting rather than losing it.
   */
  admin_allowed: boolean;
  /** Why it is unavailable, in words to show. Null when `admin_allowed`. */
  not_allowed_reason: string | null;
  /** False when this deployment cannot place calls yet (Vobiz, caller ID…). */
  voice_ready: boolean;
  warnings: string[];
  /** Calls ring, but status updates or transcripts will not work. */
  advisories: string[];
  /**
   * Which voice agent places the calls, as chosen. If vc_v1 is chosen but has
   * stopped being available, calls go out on pipecat_sarvam until it is again.
   */
  voice_engine: VoiceEngine;
  voice_engines: VoiceEngineOption[];
};

/** pipecat_sarvam: the conversational agent. vc_v1: the fixed-flow, prerecorded one. */
export type VoiceEngine = "pipecat_sarvam" | "vc_v1";

export type VoiceEngineOption = {
  id: VoiceEngine;
  label: string;
  description: string;
  available: boolean;
  /** Why it cannot be chosen, in words to show. Null when available. */
  unavailable_reason: string | null;
};

export type AiCallbackUpdate = {
  enabled?: boolean;
  delay_minutes?: number;
  voice_engine?: VoiceEngine;
};

export async function getAiCallback() {
  return apiFetch<AiCallbackSettings>("/api/v1/profile/ai-callback");
}

export async function updateAiCallback(payload: AiCallbackUpdate) {
  return apiFetch<AiCallbackSettings>("/api/v1/profile/ai-callback", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export type AiCallbackActivityItem = {
  id: string;
  conversation_id: string;
  /** Set once the timer fired and a call was placed. */
  call_id: string | null;
  customer_name: string | null;
  phone: string | null;
  created_at: string | null;
  ai_callback: AiCallbackView;
};

export type AiCallbackActivity = {
  items: AiCallbackActivityItem[];
  /** How many of `items` are in each phase. */
  counts: Record<string, number>;
};

/** Upcoming and recent AI callbacks, newest first. */
export async function getAiCallbackActivity(limit = 50) {
  return apiFetch<AiCallbackActivity>(`/api/v1/profile/ai-callback/activity?limit=${limit}`);
}

/** One AI call, as this organisation sees it: what was said and learned. */
export type AiCallDetail = {
  id: string;
  status: string;
  phone: string;
  customer_name: string | null;
  business_name: string | null;
  conversation_id: string | null;
  is_test: boolean;
  created_at: string | null;
  answered_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  outcome: string | null;
  next_action: string | null;
  summary: string | null;
  /** budget / bhk / locality / move_in / purpose, as the customer said them. */
  requirements: Record<string, string>;
  /** Anything else the call collected, named by the AI: {"Home loan": "needs one"}. */
  requirement_details?: Record<string, string>;
  language: string | null;
  /** Which voice agent took the call. Null until the call is dialled. */
  voice_engine?: VoiceEngine | null;
  transcript: { speaker: "customer" | "ai" | string; text: string }[];
  /** Server-side turn timings, available after a pipecat_sarvam test call ends. */
  latency_turns: AiCallLatencyTurn[];
  /** One-time setup timings, in milliseconds. */
  latency_setup: Record<string, number>;
  /** Why the call failed, in words a broker can act on. */
  failure_reason: string | null;
  whatsapp_followup: string | null;
  /** Listings in the post-call WhatsApp. 0 = nothing matched, so a person
   *  was handed the chat. null = a call from before the follow-up searched. */
  listings_sent?: number | null;
  /** "enquiry_callback" (automatic) or "broker_call" (placed from a chat). */
  purpose?: string | null;
  /** For a call placed from a chat: what the AI was asked to find out. */
  questions?: string[];
  /** For a call placed from a chat: the notes typed or pasted for it. */
  brief?: string | null;
  ai_callback: AiCallbackView;
};

export type AiCallLatencyTurn = {
  turn: number;
  speech_ms: number | null;
  stt_ms: number | null;
  llm_ms: number | null;
  tts_ms: number | null;
  response_ms: number | null;
};

export type AiTestCallHistoryItem = {
  id: string;
  created_at: string;
  status: string;
  voice_engine: VoiceEngine | null;
  duration_seconds: number | null;
  transcript_turns: number;
  measured_turns: number;
  response_avg_ms: number | null;
  response_p95_ms: number | null;
  speech_avg_ms: number | null;
  stt_avg_ms: number | null;
  llm_avg_ms: number | null;
  tts_avg_ms: number | null;
  latency_setup: Record<string, number>;
};

export type AiTestCallHistory = {
  items: AiTestCallHistoryItem[];
  has_more: boolean;
};

/** Stored test-call runs, newest first. Open a run with getAiCall for its transcript. */
export async function getAiTestCallHistory(limit = 20, offset = 0) {
  return apiFetch<AiTestCallHistory>(
    `/api/v1/profile/ai-callback/test-calls?limit=${limit}&offset=${offset}`,
  );
}

export async function getAiCall(callId: string) {
  return apiFetch<AiCallDetail>(
    `/api/v1/profile/ai-callback/calls/${encodeURIComponent(callId)}`,
  );
}

/** Ring your own phone with the real script, through the real path. */
export async function placeTestCall(phone?: string) {
  return apiFetch<AiCallDetail>("/api/v1/profile/ai-callback/test-call", {
    method: "POST",
    body: JSON.stringify({ phone: phone?.trim() || null }),
  });
}

/** Every AI call made for one chat, oldest first. */
export async function listConversationAiCalls(conversationId: string) {
  return apiFetch<AiCallDetail[]>(
    `/api/v1/conversations/${encodeURIComponent(conversationId)}/ai-calls`,
  );
}
