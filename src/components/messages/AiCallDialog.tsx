"use client";

/**
 * "Call with AI" for one chat: the broker decides, right now, what the AI
 * should find out on the call.
 *
 * Three ways to say it, usable together:
 * - tick saved options (Location, Rent or buy, 2 BHK or 3 BHK...); the AI asks
 *   them in the order they were ticked. Anyone can save a new option for the
 *   whole agency.
 * - add one-off questions for this call only.
 * - paste or type their own requirements and notes.
 *
 * The call goes out through the Sarvam + Pipecat voice agent. This is separate
 * from the automatic AI callback, whose settings it does not touch.
 */

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { ApiError } from "@/lib/api";
import {
  createCallQuestion,
  deleteCallQuestion,
  listCallQuestions,
  placeBrokerCall,
  type CallQuestion,
} from "@/lib/brokerCall";

const MAX_NOTES = 2000;
const MAX_ASKS = 12;

type Props = {
  isOpen: boolean;
  onClose: () => void;
  conversationId: string;
  customerName: string;
  phone: string | null;
  /** Called once the call is placed, so the chat can show its card. */
  onPlaced: () => void;
};

export default function AiCallDialog({
  isOpen,
  onClose,
  conversationId,
  customerName,
  phone,
  onPlaced,
}: Props) {
  const [questions, setQuestions] = useState<CallQuestion[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [extraInput, setExtraInput] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newAsk, setNewAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    listCallQuestions()
      .then((items) => {
        if (alive) setQuestions(items);
      })
      .catch((err) => {
        if (alive) {
          setQuestions([]);
          setError(err instanceof ApiError ? err.message : "Could not load the options.");
        }
      });
    return () => {
      alive = false;
    };
  }, [isOpen]);

  const total = chosen.length + extras.length;
  const canCall = !busy && (total > 0 || notes.trim().length > 0) && total <= MAX_ASKS;

  const toggle = (id: string) =>
    setChosen((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const addExtra = () => {
    const text = extraInput.trim();
    if (!text) return;
    setExtras((current) =>
      current.some((x) => x.toLowerCase() === text.toLowerCase()) ? current : [...current, text],
    );
    setExtraInput("");
  };

  const saveOption = async () => {
    const label = newLabel.trim();
    if (!label) return;
    setBusy(true);
    setError("");
    try {
      const saved = await createCallQuestion(label, newAsk);
      setQuestions((current) => [...(current ?? []), saved]);
      setChosen((current) => [...current, saved.id]);
      setNewLabel("");
      setNewAsk("");
      setAdding(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that option.");
    } finally {
      setBusy(false);
    }
  };

  const removeOption = async (option: CallQuestion) => {
    if (!window.confirm(`Remove "${option.label}" for everyone in your team?`)) return;
    setBusy(true);
    setError("");
    try {
      await deleteCallQuestion(option.id);
      setQuestions((current) => (current ?? []).filter((q) => q.id !== option.id));
      setChosen((current) => current.filter((x) => x !== option.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove that option.");
    } finally {
      setBusy(false);
    }
  };

  const call = async () => {
    setBusy(true);
    setError("");
    try {
      await placeBrokerCall(conversationId, {
        question_ids: chosen,
        extra_questions: extras,
        brief: notes.trim() || null,
      });
      setChosen([]);
      setExtras([]);
      setNotes("");
      onPlaced();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start the call.");
    } finally {
      setBusy(false);
    }
  };

  const chipBase =
    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition";

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="mx-4 max-w-2xl p-6 sm:p-8">
      <h2 className="pr-10 text-xl font-semibold text-gray-900 dark:text-white/90">
        Call {customerName} with AI
      </h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        The AI calls {phone || "this customer"} now and asks what you choose below. The answers
        and the transcript appear in this chat.
      </p>

      <div className="mt-6 max-h-[60vh] space-y-6 overflow-y-auto pr-1">
        {/* --- saved options ------------------------------------------------ */}
        <section>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              What should the AI ask?
            </h3>
            <span className="text-xs text-gray-400">Asked in the order you pick them</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {questions === null ? (
              <span className="text-sm text-gray-400">Loading options…</span>
            ) : (
              questions.map((option) => {
                const position = chosen.indexOf(option.id);
                const on = position >= 0;
                return (
                  <span
                    key={option.id}
                    className={`${chipBase} ${
                      on
                        ? "border-brand-500 bg-brand-500 text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                    }`}
                  >
                    <button
                      type="button"
                      title={option.ask}
                      onClick={() => toggle(option.id)}
                      aria-pressed={on}
                      className="inline-flex items-center gap-1.5"
                    >
                      {on ? (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-brand-600">
                          {position + 1}
                        </span>
                      ) : null}
                      {option.label}
                    </button>
                    {!option.builtin ? (
                      <button
                        type="button"
                        onClick={() => void removeOption(option)}
                        aria-label={`Remove ${option.label}`}
                        className={`-mr-1 rounded-full px-1 leading-none ${
                          on ? "text-white/80 hover:text-white" : "text-gray-400 hover:text-error-500"
                        }`}
                      >
                        ×
                      </button>
                    ) : null}
                  </span>
                );
              })
            )}
            {questions !== null && !adding ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className={`${chipBase} border-dashed border-gray-300 text-gray-500 hover:border-brand-400 hover:text-brand-600 dark:border-gray-600 dark:text-gray-400`}
              >
                + New option
              </button>
            ) : null}
          </div>

          {adding ? (
            <div className="mt-3 space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                maxLength={80}
                placeholder="Option name, e.g. Parking"
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90"
              />
              <input
                value={newAsk}
                onChange={(e) => setNewAsk(e.target.value)}
                maxLength={300}
                placeholder="What should the AI find out? (optional) e.g. Whether they need covered parking"
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-400">Saved for everyone in your team.</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setNewLabel("");
                      setNewAsk("");
                    }}
                    className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || !newLabel.trim()}
                    onClick={() => void saveOption()}
                    className="rounded-lg bg-brand-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
                  >
                    Save option
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {/* --- one-off questions --------------------------------------------- */}
        <section>
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Also ask, for this call only
          </h3>
          <div className="mt-2 flex gap-2">
            <input
              value={extraInput}
              onChange={(e) => setExtraInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addExtra();
                }
              }}
              maxLength={300}
              placeholder="e.g. Do they want a corner flat?"
              className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90"
            />
            <button
              type="button"
              onClick={addExtra}
              disabled={!extraInput.trim()}
              className="rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            >
              Add
            </button>
          </div>
          {extras.length > 0 ? (
            <ol className="mt-2 space-y-1">
              {extras.map((text, index) => (
                <li
                  key={text}
                  className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-1.5 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-200"
                >
                  <span>
                    {chosen.length + index + 1}. {text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExtras((current) => current.filter((x) => x !== text))}
                    aria-label={`Remove ${text}`}
                    className="text-gray-400 hover:text-error-500"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </section>

        {/* --- notes ---------------------------------------------------------- */}
        <section>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              Your requirements or notes
            </h3>
            <span className="text-xs text-gray-400">
              {notes.length}/{MAX_NOTES}
            </span>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, MAX_NOTES))}
            rows={4}
            placeholder={
              "Paste or type what the AI should know or find out, e.g.\n" +
              "We only have 2 BHK and 3 BHK in Sector 62. Ask if they can visit this Sunday."
            }
            className="mt-2 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm dark:border-gray-700 dark:text-white/90"
          />
        </section>
      </div>

      {error ? (
        <p className="mt-4 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}
      {total > MAX_ASKS ? (
        <p className="mt-4 text-sm text-warning-600">
          Pick at most {MAX_ASKS} things to ask; a phone call should stay short.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-gray-500">
          {total > 0
            ? `${total} question${total === 1 ? "" : "s"}${notes.trim() ? " + your notes" : ""}`
            : notes.trim()
              ? "Your notes only"
              : "Choose something to ask, or write notes"}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canCall}
            onClick={() => void call()}
            className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {busy ? "Starting…" : "Call now"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
