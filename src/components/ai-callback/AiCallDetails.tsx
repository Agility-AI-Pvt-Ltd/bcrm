"use client";

/**
 * What one AI call learned: the summary, the requirements it gathered (budget,
 * BHK, locality, move-in) and the transcript. Used on the AI Callback page and
 * inside the customer's chat on Messages.
 */

import { useEffect, useState } from "react";
import type { AiCallDetail, AiCallLatencyTurn, VoiceEngine } from "@/lib/aiCallback";

const LATENCY_BASELINE_KEY = "bcrm-ai-callback-latency-baseline-v1";
const LATENCY_FIELDS = [
  ["response_ms", "Response"],
  ["speech_ms", "Speech"],
  ["stt_ms", "STT"],
  ["llm_ms", "LLM + turn wait"],
  ["tts_ms", "TTS"],
] as const;
type LatencyField = (typeof LATENCY_FIELDS)[number][0];
type LatencyBaseline = Record<LatencyField, number | null>;

function average(turns: AiCallLatencyTurn[], field: LatencyField): number | null {
  const values = turns.map((turn) => turn[field]).filter((value): value is number =>
    typeof value === "number" && Number.isFinite(value),
  );
  return values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;
}

function formatMs(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? `${value} ms` : "—";
}

function LatencyPanel({ turns, setup }: { turns: AiCallLatencyTurn[]; setup: Record<string, number> }) {
  const [baseline, setBaseline] = useState<LatencyBaseline | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      const saved = JSON.parse(localStorage.getItem(LATENCY_BASELINE_KEY) || "null");
      if (saved && typeof saved === "object") {
        queueMicrotask(() => {
          if (!cancelled) setBaseline(saved as LatencyBaseline);
        });
      }
    } catch {
      // Storage can be unavailable in private browsing; timings still display.
    }
    return () => { cancelled = true; };
  }, []);

  const saveBaseline = () => {
    const next = Object.fromEntries(
      LATENCY_FIELDS.map(([field]) => [field, average(turns, field)]),
    ) as LatencyBaseline;
    try {
      localStorage.setItem(LATENCY_BASELINE_KEY, JSON.stringify(next));
      setBaseline(next);
    } catch {
      // Keep the current values visible even when persistence is unavailable.
    }
  };

  const responseValues = turns
    .map((turn) => turn.response_ms)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .sort((a, b) => a - b);
  const p95 = responseValues.length
    ? responseValues[Math.ceil(responseValues.length * 0.95) - 1]
    : null;

  return (
    <section className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-medium text-gray-800 dark:text-gray-200">Voice response timing</h4>
        {turns.length > 0 ? (
          <button
            type="button"
            onClick={saveBaseline}
            className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 dark:border-gray-600 dark:text-gray-200"
          >
            Save as baseline
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Server timing from speech end to first generated audio. Phone network and playback delay are
        excluded. LLM includes the turn-silence wait.
      </p>
      {Object.keys(setup).length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
          {typeof setup.context_fetch_ms === "number" ? <span>CRM context fetch: {formatMs(setup.context_fetch_ms)}</span> : null}
          {typeof setup.answered_report_ms === "number" ? <span>Answered status report: {formatMs(setup.answered_report_ms)}</span> : null}
          {typeof setup.greeting_queued_ms === "number" ? <span>Stream start → greeting queued: {formatMs(setup.greeting_queued_ms)}</span> : null}
        </div>
      ) : null}
      {turns.length === 0 ? (
        <p className="mt-2 text-xs text-gray-500">
          Measurements appear after the test call is saved. If this stays empty, check that the
          updated voice agent and backend are running.
        </p>
      ) : (
        <>
          <p className="mt-3 text-xs text-gray-500">
            {turns.length} measured {turns.length === 1 ? "turn" : "turns"} · Response p95: {formatMs(p95)}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {LATENCY_FIELDS.map(([field, label]) => {
              const current = average(turns, field);
              const old = baseline?.[field];
              const delta = current !== null && typeof old === "number" && old > 0
                ? Math.round(((current - old) / old) * 100)
                : null;
              return (
                <div key={field} className="rounded-md bg-gray-50 p-2 dark:bg-white/[0.04]">
                  <span className="block text-xs text-gray-500">{label} average</span>
                  <strong className="block text-base text-gray-800 dark:text-gray-100">{formatMs(current)}</strong>
                  {delta !== null ? (
                    <span className={`text-xs ${delta < 0 ? "text-success-600" : delta > 0 ? "text-error-600" : "text-gray-500"}`}>
                      {delta < 0 ? "↓" : delta > 0 ? "↑" : "="} {Math.abs(delta)}% vs baseline
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-gray-500">
                <tr><th className="py-1 pr-3">Turn</th>{LATENCY_FIELDS.map(([field, label]) => <th key={field} className="py-1 pr-3">{label}</th>)}</tr>
              </thead>
              <tbody>
                {turns.map((turn, index) => (
                  <tr key={`${turn.turn}-${index}`} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="py-1 pr-3">{turn.turn}</td>
                    {LATENCY_FIELDS.map(([field]) => <td key={field} className="py-1 pr-3 whitespace-nowrap">{formatMs(turn[field])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** The two agents an AI call can run on, by the names the settings use. */
const VOICE_AGENTS: Record<VoiceEngine, { label: string; className: string }> = {
  pipecat_sarvam: {
    label: "Conversational AI (pipecat_sarvam)",
    className: "bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300",
  },
  vc_v1: {
    label: "Flow voice (vc_v1)",
    className: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  },
};

const REQUIREMENT_LABELS: Record<string, string> = {
  budget: "Budget",
  bhk: "BHK",
  locality: "Locality",
  move_in: "Move-in",
  purpose: "Buy / rent",
};

const LANGUAGE_NAMES: Record<string, string> = {
  "hi-IN": "Hindi / English",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
};

export function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} min ${s} s` : `${s} s`;
}

/**
 * What the post-call WhatsApp actually carried. "Details sent on WhatsApp" was
 * shown for a message that contained no details at all, so the count is named:
 * homes if the inventory had any, and the handoff if it did not.
 */
function whatsappFact(call: AiCallDetail): string | null {
  if (call.whatsapp_followup !== "sent") return null;
  const sent = call.listings_sent;
  if (sent === null || sent === undefined) return "details sent on WhatsApp";
  if (sent === 0) return "no matching listing — handed to an agent";
  return `${sent} ${sent === 1 ? "option" : "options"} sent on WhatsApp`;
}

export default function AiCallDetails({ call, transcriptOpen = false }: { call: AiCallDetail; transcriptOpen?: boolean }) {
  const requirements: [string, string][] = [
    ...Object.entries(call.requirements || {}).map(
      ([key, value]) => [REQUIREMENT_LABELS[key] ?? key, value] as [string, string],
    ),
    ...Object.entries(call.requirement_details || {}),
  ];
  const facts = [
    formatDuration(call.duration_seconds),
    call.language ? LANGUAGE_NAMES[call.language] ?? call.language : null,
    call.outcome ? call.outcome.replace(/_/g, " ") : null,
    whatsappFact(call),
  ].filter(Boolean);

  return (
    <div className="space-y-3 text-sm">
      {call.failure_reason ? (
        <p className="rounded-md bg-error-50 px-3 py-2 text-xs text-error-700 dark:bg-error-500/10 dark:text-error-400">
          {call.failure_reason}
        </p>
      ) : null}

      {call.voice_engine ? (
        <p className="text-xs text-gray-500">
          Voice agent:{" "}
          <span
            className={`rounded-full px-2 py-0.5 font-medium ${
              VOICE_AGENTS[call.voice_engine]?.className ?? VOICE_AGENTS.pipecat_sarvam.className
            }`}
          >
            {VOICE_AGENTS[call.voice_engine]?.label ?? call.voice_engine}
          </span>
        </p>
      ) : null}

      {facts.length > 0 ? (
        <p className="text-xs text-gray-500">{facts.join(" · ")}</p>
      ) : null}

      {call.summary ? (
        <p className="text-gray-700 dark:text-gray-200">{call.summary}</p>
      ) : null}

      {call.is_test && call.voice_engine === "pipecat_sarvam" ? (
        <LatencyPanel turns={call.latency_turns || []} setup={call.latency_setup || {}} />
      ) : null}

      {requirements.length > 0 ? (
        <div>
          <p className="mb-1.5 text-xs font-medium text-gray-500">Gathered on the call</p>
          <div className="flex flex-wrap gap-1.5">
            {requirements.map(([key, value]) => (
              <span
                key={key}
                className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                <span className="text-gray-400">{key}:</span> {value}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {call.transcript.length > 0 ? (
        <details open={transcriptOpen || undefined} className="group rounded-lg border border-gray-200 dark:border-gray-700">
          <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-gray-600 dark:text-gray-300">
            Transcript ({call.transcript.length} turns)
          </summary>
          <ol className="max-h-80 space-y-2 overflow-y-auto border-t border-gray-100 px-3 py-3 dark:border-gray-800">
            {call.transcript.map((turn, index) => (
              <li key={index} className="flex gap-2 text-xs leading-relaxed">
                <span
                  className={`w-16 shrink-0 font-semibold ${
                    turn.speaker === "customer" ? "text-gray-700 dark:text-gray-200" : "text-brand-600 dark:text-brand-400"
                  }`}
                >
                  {turn.speaker === "customer" ? "Customer" : call.business_name || "AI"}
                </span>
                <span className="text-gray-700 dark:text-gray-300">{turn.text}</span>
              </li>
            ))}
          </ol>
        </details>
      ) : call.answered_at ? (
        <p className="text-xs text-gray-500">The transcript will appear once the call is saved.</p>
      ) : null}
    </div>
  );
}
