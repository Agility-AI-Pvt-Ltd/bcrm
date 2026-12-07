"use client";

import { useCallback, useEffect, useState } from "react";
import { failureText } from "@/lib/api";
import {
  getAiCall,
  getAiTestCallHistory,
  type AiCallDetail,
  type AiTestCallHistory,
  type AiTestCallHistoryItem,
} from "@/lib/aiCallback";
import AiCallDetails from "@/components/ai-callback/AiCallDetails";

const PAGE_SIZE = 20;

function ms(value: number | null): string {
  return value === null ? "—" : `${value} ms`;
}

function change(current: number | null, previous: number | null): string | null {
  if (current === null || previous === null || previous <= 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  return `${percent < 0 ? "↓" : percent > 0 ? "↑" : "="} ${Math.abs(percent)}% vs previous`;
}

function largestStage(item: AiTestCallHistoryItem): string | null {
  const stages = [
    { label: "STT", value: item.stt_avg_ms },
    { label: "LLM + turn wait", value: item.llm_avg_ms },
    { label: "TTS", value: item.tts_avg_ms },
  ];
  const measured = stages.filter((stage) => stage.value !== null);
  return measured.length
    ? [...measured].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0].label
    : null;
}

export default function AiTestCallHistory({ refreshKey }: { refreshKey: string }) {
  const [history, setHistory] = useState<AiTestCallHistory | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [openCallId, setOpenCallId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AiCallDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setHistory(await getAiTestCallHistory(PAGE_SIZE));
      setError("");
    } catch (err) {
      setError(failureText(err, "Could not load test-call history."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshKey]);

  const loadMore = async () => {
    if (!history || !history.has_more || loading) return;
    setLoading(true);
    try {
      const next = await getAiTestCallHistory(PAGE_SIZE, history.items.length);
      setHistory({ items: [...history.items, ...next.items], has_more: next.has_more });
      setError("");
    } catch (err) {
      setError(failureText(err, "Could not load more test calls."));
    } finally {
      setLoading(false);
    }
  };

  const toggle = async (callId: string) => {
    if (openCallId === callId) {
      setOpenCallId(null);
      return;
    }
    setOpenCallId(callId);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await getAiCall(callId));
      setError("");
    } catch (err) {
      setError(failureText(err, "Could not load the call transcript."));
    } finally {
      setDetailLoading(false);
    }
  };

  const items = history?.items ?? [];
  return (
    <div className="mt-8 border-t border-gray-200 pt-5 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold text-gray-800 dark:text-white/90">Test-call history</h4>
          <p className="mt-1 text-xs text-gray-500">
            Stored calls and transcripts for this organisation. Timing averages compare each run with the previous measured call.
          </p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading}
          className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      {error ? <p className="mt-3 text-xs text-error-500">{error}</p> : null}
      {!history && loading ? <p className="mt-4 text-sm text-gray-500">Loading test calls…</p> : null}
      {history && items.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">No test calls yet. Place one above to start a comparison.</p>
      ) : null}
      {items.length > 0 ? (
        <div className="mt-4 space-y-2">
          {items.map((item, index) => {
            const previous = items.slice(index + 1).find((candidate) => candidate.response_avg_ms !== null);
            const delta = change(item.response_avg_ms, previous?.response_avg_ms ?? null);
            const slower = delta?.startsWith("↑");
            const mainDelay = largestStage(item);
            return (
              <div key={item.id} className="rounded-lg border border-gray-200 dark:border-gray-700">
                <button type="button" onClick={() => void toggle(item.id)}
                  aria-expanded={openCallId === item.id}
                  className="grid w-full gap-2 p-3 text-left text-xs sm:grid-cols-[minmax(140px,1.5fr)_repeat(5,minmax(80px,1fr))]">
                  <span>
                    <strong className="block text-gray-800 dark:text-gray-100">{new Date(item.created_at).toLocaleString()}</strong>
                    <span className="text-gray-500">{item.status.replaceAll("_", " ")} · {item.measured_turns} measured turns · {item.transcript_turns} transcript turns</span>
                  </span>
                  <span><span className="block text-gray-500">Response avg</span><strong>{ms(item.response_avg_ms)}</strong>
                    {delta ? <span className={`block ${slower ? "text-error-600" : "text-success-600"}`}>{delta}</span> : null}</span>
                  <span><span className="block text-gray-500">Response p95</span>{ms(item.response_p95_ms)}</span>
                  <span><span className="block text-gray-500">STT avg</span>{ms(item.stt_avg_ms)}</span>
                  <span><span className="block text-gray-500">LLM + wait avg</span>{ms(item.llm_avg_ms)}</span>
                  <span><span className="block text-gray-500">TTS avg</span>{ms(item.tts_avg_ms)}</span>
                  {mainDelay ? <span className="text-gray-500 sm:col-span-6">Largest measured stage: {mainDelay}</span> : null}
                </button>
                {openCallId === item.id ? (
                  <div className="border-t border-gray-200 p-3 dark:border-gray-700">
                    {detailLoading ? <p className="text-xs text-gray-500">Loading transcript…</p> : null}
                    {detail?.id === item.id ? <AiCallDetails call={detail} transcriptOpen /> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
          {history?.has_more ? (
            <button type="button" onClick={() => void loadMore()} disabled={loading}
              className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">
              {loading ? "Loading…" : "Load older test calls"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
