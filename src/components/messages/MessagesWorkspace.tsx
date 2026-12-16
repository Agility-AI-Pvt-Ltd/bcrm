"use client";

/**
 * Messages — every WhatsApp conversation the AI is having, in one screen.
 *
 * The screen exists to answer one question quickly: who is worth a message right
 * now. So the list is sortable by the things that actually decide that (how
 * interested the customer is, who replied most recently, who is waiting on us,
 * whose visit is soonest) and every filter narrows the same set the group builder
 * then acts on.
 *
 * That last part is the important bit of plumbing. "Select these customers and use
 * them in WhatsApp Outreach" is implemented by materialising the selection as an
 * ordinary named contact list — the same object a spreadsheet upload creates. So a
 * group inherits every campaign rule that already exists (dedupe, skip reasons,
 * not-messaged-only, auto-nurture) without a single new line of campaign code, and
 * it shows up in the Outreach list picker straight away.
 *
 * Ticking rows only ever selects what is on screen. "Select all N matching" is a
 * separate, explicit choice, and the backend re-reads the filters from the query
 * string in that case — the client cannot widen the set by editing a request.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ChatPanel from "@/components/messages/ChatPanel";
import CustomerDetailsPanel from "@/components/messages/CustomerDetailsPanel";
import FilteredMessagesPanel from "@/components/messages/FilteredMessagesPanel";
import MessageFilters from "@/components/messages/MessageFilters";
import ThreadList from "@/components/messages/ThreadList";
import { FIELD, LABEL } from "@/components/messages/tokens";
import { ApiError } from "@/lib/api";
import { listConversationAiCalls, type AiCallDetail } from "@/lib/aiCallback";
import { BROKER_CALL_PURPOSE } from "@/lib/brokerCall";

/** Call statuses after which nothing on the card changes any more. */
const BROKER_CALL_DONE = new Set(["completed", "no_answer", "busy", "failed", "canceled"]);
import {
  activeFilterCount,
  createGroup,
  DEFAULT_INBOX_SORT,
  getInboxVocabulary,
  getThread,
  INBOX_COUNT_LABELS,
  listMessages,
  listThreads,
  sendManualMessage,
  AI_CALLBACK_LIVE_PHASES,
  type FilterVocabulary,
  type InboxFilters,
  type InboxMessage,
  type InboxThread,
  type InboxThreadDetail,
  type InboxThreadPage,
} from "@/lib/inbox";

const PAGE_SIZE = 25;
const MESSAGE_PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 350;
/** How often to re-read while an AI callback is counting down or on the line. */
const AI_CALLBACK_POLL_MS = 10_000;

/** The counts strip doubles as one-click filters, in the order a broker triages. */
const COUNT_FILTERS: { key: string; patch: Partial<InboxFilters> | null }[] = [
  { key: "total", patch: null },
  { key: "awaiting_reply", patch: { awaiting: true } },
  { key: "hot", patch: { band: "hot" } },
  { key: "inside_window", patch: { window: "open" } },
  { key: "scheduled", patch: { scheduled: true } },
  { key: "replied", patch: { replied: true } },
];

export default function MessagesWorkspace() {
  const searchParams = useSearchParams();
  const conversationFromUrl = searchParams.get("conversation");
  const [vocabulary, setVocabulary] = useState<FilterVocabulary | null>(null);

  const [filters, setFilters] = useState<InboxFilters>({});
  const [sort, setSort] = useState<string>(DEFAULT_INBOX_SORT);
  const [offset, setOffset] = useState(0);
  const [searchInput, setSearchInput] = useState("");

  const [page, setPage] = useState<InboxThreadPage | null>(null);
  const [loadingThreads, setLoadingThreads] = useState(true);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InboxThreadDetail | null>(null);
  const [showDetails, setShowDetails] = useState(true);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  // AI calls made for the open chat, shown as cards in its timeline.
  const [aiCalls, setAiCalls] = useState<AiCallDetail[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [groupName, setGroupName] = useState("");
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [madeGroup, setMadeGroup] = useState<{ id: string; name: string; rows: number } | null>(
    null,
  );

  const [notice, setNotice] = useState("");
  const say = useCallback((message: string) => setNotice(message), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Typing narrows the list, but not once per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => {
        const term = searchInput.trim();
        if ((current.search || "") === term) return current;
        return { ...current, search: term || undefined };
      });
      setOffset(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    void (async () => {
      try {
        setVocabulary(await getInboxVocabulary());
      } catch {
        // The controls fall back to the bundled vocabulary, so this is not fatal.
      }
    })();
  }, []);

  const loadThreads = useCallback(async () => {
    setLoadingThreads(true);
    try {
      setPage(await listThreads({ filters, sort, limit: PAGE_SIZE, offset }));
    } catch (error) {
      say(error instanceof ApiError ? error.message : "Could not load the chats.");
    } finally {
      setLoadingThreads(false);
    }
  }, [filters, sort, offset, say]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const openThread = useCallback(
    async (conversationId: string) => {
      setActiveId(conversationId);
      setLoadingThread(true);
      try {
        const [threadDetail, messagePage, calls] = await Promise.all([
          getThread(conversationId),
          listMessages(conversationId, { limit: MESSAGE_PAGE_SIZE }),
          // A chat must still open if the call list cannot be read.
          listConversationAiCalls(conversationId).catch(() => [] as AiCallDetail[]),
        ]);
        setDetail(threadDetail);
        setAiCalls(calls);
        setMessages(messagePage.items);
        setHasMore(messagePage.has_more);
      } catch (error) {
        say(error instanceof ApiError ? error.message : "Could not open that chat.");
      } finally {
        setLoadingThread(false);
      }
    },
    [say],
  );

  useEffect(() => {
    if (conversationFromUrl) void openThread(conversationFromUrl);
  }, [conversationFromUrl, openThread]);

  // With no chat open (and none named in the link), open the first chat in the
  // list, so the page never lands on an empty "pick a chat" panel. Only when
  // nothing is open: a refresh or a filter change never switches the chat the
  // broker is reading.
  const firstThreadId = page?.items[0]?.conversation_id ?? null;
  useEffect(() => {
    if (!activeId && !conversationFromUrl && firstThreadId) void openThread(firstThreadId);
  }, [activeId, conversationFromUrl, firstThreadId, openThread]);

  // While any AI callback on screen is counting down or on the line, re-read the
  // list and the open chat's header so "AI call in 0:00" turns into "Ringing",
  // then "done" or "failed", without the broker pressing Refresh. Quiet reads:
  // no loading states, and the transcript is left alone.
  const callbackLive = useMemo(() => {
    const live = (phase?: string | null) => !!phase && AI_CALLBACK_LIVE_PHASES.has(phase);
    return (
      (page?.items ?? []).some((thread) => live(thread.ai_callback?.phase)) ||
      live(detail?.thread.ai_callback?.phase) ||
      // The transcript is saved a few seconds after hang-up; keep reading until
      // the call card has it.
      aiCalls.some((call) => !!call.answered_at && call.transcript.length === 0) ||
      // A call placed from this chat ("Call with AI") until it finishes.
      aiCalls.some(
        (call) => call.purpose === BROKER_CALL_PURPOSE && !BROKER_CALL_DONE.has(call.status),
      )
    );
  }, [page, detail, aiCalls]);

  useEffect(() => {
    if (!callbackLive) return;
    const timer = setInterval(() => {
      void (async () => {
        try {
          setPage(await listThreads({ filters, sort, limit: PAGE_SIZE, offset }));
          if (activeId) {
            const [fresh, calls] = await Promise.all([
              getThread(activeId),
              listConversationAiCalls(activeId).catch(() => null),
            ]);
            setDetail((current) =>
              current && current.thread.conversation_id === activeId ? fresh : current,
            );
            if (calls) setAiCalls(calls);
          }
        } catch {
          // The next tick tries again; a failed background read is not worth a toast.
        }
      })();
    }, AI_CALLBACK_POLL_MS);
    return () => clearInterval(timer);
  }, [callbackLive, filters, sort, offset, activeId]);

  /** Offset walks backwards from the latest message, so older pages prepend. */
  const loadOlder = useCallback(async () => {
    if (!activeId) return;
    setLoadingOlder(true);
    try {
      const older = await listMessages(activeId, {
        limit: MESSAGE_PAGE_SIZE,
        offset: messages.length,
      });
      setMessages((current) => [...older.items, ...current]);
      setHasMore(older.has_more);
    } catch (error) {
      say(error instanceof ApiError ? error.message : "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  }, [activeId, messages.length, say]);

  const send = useCallback(
    async (text: string) => {
      if (!activeId) return false;
      setSending(true);
      try {
        const result = await sendManualMessage(activeId, text);
        if (!result.sent) {
          say(result.error || "WhatsApp would not accept that message.");
          return false;
        }
        if (result.message) {
          const appended = result.message;
          setMessages((current) => [...current, appended]);
        }
        say("Sent to their WhatsApp.");
        // The reply counters and the window clock both moved, so refresh the
        // header and the row rather than leaving stale numbers on screen.
        void openThread(activeId);
        void loadThreads();
        return true;
      } catch (error) {
        say(error instanceof ApiError ? error.message : "Could not send that message.");
        return false;
      } finally {
        setSending(false);
      }
    },
    [activeId, say, openThread, loadThreads],
  );

  // --- filters ---------------------------------------------------------------

  const patchFilters = useCallback((patch: Partial<InboxFilters>) => {
    setFilters((current) => {
      const next = { ...current, ...patch };
      for (const key of Object.keys(next) as (keyof InboxFilters)[]) {
        if (next[key] === undefined) delete next[key];
      }
      return next;
    });
    setOffset(0);
    setSelectAllMatching(false);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
    setSearchInput("");
    setOffset(0);
    setSelectAllMatching(false);
  }, []);

  const activeCount = useMemo(() => activeFilterCount(filters), [filters]);
  const filtered = activeCount > 0;
  // Memoised because `toggleAllOnPage` closes over it: a fresh [] each render
  // would rebuild that callback every time and re-render every row with it.
  const threads: InboxThread[] = useMemo(() => page?.items ?? [], [page]);
  const total = page?.total ?? 0;
  const counts = page?.counts ?? {};

  // --- selection -------------------------------------------------------------

  const toggleSelect = useCallback((conversationId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(conversationId)) next.delete(conversationId);
      else next.add(conversationId);
      return next;
    });
    setSelectAllMatching(false);
  }, []);

  const toggleAllOnPage = useCallback(() => {
    setSelected((current) => {
      const next = new Set(current);
      const allSelected = threads.every((thread) => next.has(thread.conversation_id));
      for (const thread of threads) {
        if (allSelected) next.delete(thread.conversation_id);
        else next.add(thread.conversation_id);
      }
      return next;
    });
    setSelectAllMatching(false);
  }, [threads]);

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setSelectAllMatching(false);
    setGroupName("");
  }, []);

  const groupSize = selectAllMatching ? total : selected.size;

  const makeGroup = useCallback(async () => {
    if (groupSize === 0) return;
    setCreating(true);
    try {
      const result = await createGroup({
        name: groupName.trim() || undefined,
        conversationIds: selectAllMatching ? [] : Array.from(selected),
        selectAllMatching,
        filters,
      });
      setMadeGroup({ id: result.dataset_id, name: result.name, rows: result.row_count });
      setSelected(new Set());
      setSelectAllMatching(false);
      setGroupName("");
      say(result.message);
    } catch (error) {
      say(error instanceof ApiError ? error.message : "Could not build that group.");
    } finally {
      setCreating(false);
    }
  }, [groupSize, groupName, selectAllMatching, selected, filters, say]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Messages" />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white/90">
            Every conversation, in one place
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
            Read what the AI said and what the customer answered, see how interested
            they are before you spend a message, and step in yourself when something
            important needs saying.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadThreads();
            if (activeId) void openThread(activeId);
          }}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
        >
          Refresh
        </button>
      </div>

      <FilteredMessagesPanel onReleased={() => void loadThreads()} />

      {/* One strip rather than six floating cards, split by hairlines. The rules
          are the 1px parent background showing through a `gap-px` grid, which is
          the only way they stay clean at every breakpoint the grid wraps at. */}
      <div className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-gray-200 bg-gray-200 sm:grid-cols-3 lg:grid-cols-6 dark:border-gray-800 dark:bg-gray-800">
        {COUNT_FILTERS.map(({ key, patch }) => {
          const on = patch
            ? Object.entries(patch).every(
                ([name, value]) => filters[name as keyof InboxFilters] === value,
              )
            : activeCount === 0;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => (patch ? patchFilters(patch) : clearFilters())}
              className={`px-4 py-3.5 text-left transition ${
                on
                  ? "bg-brand-50 dark:bg-brand-500/10"
                  : "bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-white/[0.03]"
              }`}
            >
              <p
                className={`text-xl font-semibold tabular-nums ${
                  on
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-gray-800 dark:text-white/90"
                }`}
              >
                {counts[key as keyof typeof counts] ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-gray-500">
                {INBOX_COUNT_LABELS[key]}
              </p>
            </button>
          );
        })}
      </div>

      {madeGroup && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 dark:border-brand-500/40 dark:bg-brand-500/10">
          <p className="text-sm text-gray-700 dark:text-gray-200">
            <span className="font-medium">“{madeGroup.name}”</span> is ready with{" "}
            {madeGroup.rows} customer{madeGroup.rows === 1 ? "" : "s"}. Message them on
            WhatsApp.
          </p>
          <div className="flex items-center gap-2">
            <a
              href={`/outreach?dataset=${encodeURIComponent(madeGroup.id)}`}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
            >
              Message on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setMadeGroup(null)}
              className="text-xs font-medium text-gray-500 hover:text-gray-700"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="sticky top-0 z-10 mb-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <MessageFilters
          filters={filters}
          sort={sort}
          vocabulary={vocabulary}
          activeCount={activeCount}
          searchInput={searchInput}
          onSearchInput={setSearchInput}
          onPatch={patchFilters}
          onSort={(next) => {
            setSort(next);
            setOffset(0);
          }}
          onClear={clearFilters}
        />
      </div>

      <div
        className={`grid grid-cols-1 gap-5 ${
          showDetails && detail
            ? "xl:grid-cols-[340px_minmax(0,1fr)_340px]"
            : "lg:grid-cols-[340px_minmax(0,1fr)]"
        }`}
      >
        {/* --- list column ---------------------------------------------------- */}
        <div className="flex max-h-[calc(100vh-13rem)] min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                {filtered ? "Matching conversations" : "All conversations"}
              </p>
              <p className="mt-0.5 text-[11px] text-gray-500">
                {loadingThreads
                  ? "Updating results…"
                  : `${total} conversation${total === 1 ? "" : "s"}`}
              </p>
            </div>
            {filtered && (
              <button
                type="button"
                onClick={clearFilters}
                className="shrink-0 text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <ThreadList
              threads={threads}
              loading={loadingThreads}
              filtered={filtered}
              activeId={activeId}
              selected={selected}
              onOpen={(thread) => void openThread(thread.conversation_id)}
              onToggleSelect={toggleSelect}
              onToggleAllOnPage={toggleAllOnPage}
            />
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-gray-100 px-4 py-2.5 dark:border-gray-800">
            <span className="text-[11px] text-gray-500">
              {threads.length ? offset + 1 : 0}–{offset + threads.length} of {total}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loadingThreads || offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="rounded-lg border border-gray-300 px-2.5 py-1 text-[11px] font-medium text-gray-700 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={loadingThreads || offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="rounded-lg border border-gray-300 px-2.5 py-1 text-[11px] font-medium text-gray-700 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* --- chat column ---------------------------------------------------- */}
        <div className="flex max-h-[calc(100vh-13rem)] min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <ChatPanel
            detail={detail}
            messages={messages}
            aiCalls={aiCalls}
            hasMore={hasMore}
            loading={loadingThread}
            loadingOlder={loadingOlder}
            sending={sending}
            onLoadOlder={() => void loadOlder()}
            onSend={send}
            onRefresh={() => {
              if (activeId) void openThread(activeId);
            }}
            onAiCallPlaced={() => {
              say("Calling now. The call appears in this chat, and its answers when it ends.");
              if (activeId) void openThread(activeId);
            }}
            showDetails={showDetails}
            onToggleDetails={() => setShowDetails(!showDetails)}
          />
        </div>

        {/* --- details column ------------------------------------------------- */}
        {showDetails && detail && (
          <div className="hidden max-h-[calc(100vh-13rem)] min-h-[32rem] flex-col overflow-y-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03] xl:flex">
            <CustomerDetailsPanel
              conversationId={detail.thread.conversation_id}
              onChanged={() => {
                void openThread(detail.thread.conversation_id);
                void loadThreads();
              }}
              profile={detail.profile}
              interest={detail.interest}
              qualification={detail.qualification}
              appointments={detail.appointments}
            />
          </div>
        )}
      </div>

      {/* --- group builder --------------------------------------------------- */}
      {(selected.size > 0 || selectAllMatching) && (
        <div className="sticky bottom-4 z-40 mt-5 rounded-2xl border border-brand-200 bg-white px-5 py-4 shadow-theme-lg dark:border-brand-500/40 dark:bg-gray-900">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {groupSize} customer{groupSize === 1 ? "" : "s"} selected
              </p>
              <p className="mt-0.5 text-[11px] text-gray-500">
                Name them and they become a list you can pick in WhatsApp Outreach.
                Duplicate phone numbers are merged, so nobody gets messaged twice.
              </p>
              {filtered && total > threads.length && (
                <label className="mt-2 flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-400">
                  <input
                    type="checkbox"
                    checked={selectAllMatching}
                    onChange={(event) => setSelectAllMatching(event.target.checked)}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                  />
                  Use all {total} customers matching these filters, not just this page
                </label>
              )}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className={`${LABEL} mb-1`}>Group name</span>
                <input
                  type="text"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="Hot leads · Whitefield 3BHK"
                  className={`${FIELD} w-64`}
                />
              </label>
              <button
                type="button"
                onClick={() => void makeGroup()}
                disabled={creating || groupSize === 0}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {creating ? "Building…" : "Create group"}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
          {notice}
        </div>
      )}
    </div>
  );
}
