/**
 * An AI call placed from a chat on the Messages screen, on demand, through the
 * Sarvam + Pipecat voice agent. The broker picks what the AI should find out
 * (saved options and/or one-off questions) and can paste their own notes.
 *
 * Separate from the automatic AI callback (`lib/aiCallback.ts`).
 */

import { apiFetch } from "@/lib/api";
import type { AiCallDetail } from "@/lib/aiCallback";

export type CallQuestion = {
  id: string;
  label: string;
  /** What the AI is told to find out. */
  ask: string;
  /** Built-in options cannot be removed. */
  builtin: boolean;
};

export type BrokerCallRequest = {
  question_ids: string[];
  extra_questions: string[];
  brief: string | null;
};

export const BROKER_CALL_PURPOSE = "broker_call";

export async function listCallQuestions() {
  return apiFetch<CallQuestion[]>("/api/v1/ai-call-questions");
}

export async function createCallQuestion(label: string, ask?: string) {
  return apiFetch<CallQuestion>("/api/v1/ai-call-questions", {
    method: "POST",
    body: JSON.stringify({ label, ask: ask?.trim() || null }),
  });
}

export async function deleteCallQuestion(id: string) {
  return apiFetch<{ deleted: boolean }>(
    `/api/v1/ai-call-questions/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function placeBrokerCall(conversationId: string, body: BrokerCallRequest) {
  return apiFetch<AiCallDetail>(
    `/api/v1/conversations/${encodeURIComponent(conversationId)}/ai-call`,
    { method: "POST", body: JSON.stringify(body) },
  );
}
