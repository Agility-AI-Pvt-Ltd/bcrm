export type SummarySegment = {
  key: string;
  label: string;
  count: number;
  /** A few words under the count. */
  hint: string;
  /** The full explanation, as a tooltip. */
  title: string;
  /** Tailwind background class for the dot and the bar. */
  dot: string;
  active: boolean;
  onClick: () => void;
};

/** A titled card: a total, a stacked bar of the parts, and one tile per part.
 *  Each tile filters the table below; pressing it again clears the filter. */
export default function SummaryCard({
  title,
  note,
  total,
  extra,
  segments,
  columns,
}: {
  title: string;
  note: string;
  total: number;
  extra?: string;
  segments: SummarySegment[];
  columns: string;
}) {
  const shown = segments.filter((segment) => segment.count > 0);
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white/90">{title}</h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{note}</p>
        </div>
        <div className="shrink-0 text-right text-sm text-gray-500 dark:text-gray-400">
          {total} {total === 1 ? "lead" : "leads"}
          {extra ? <div className="text-[11px]">{extra}</div> : null}
        </div>
      </div>

      {/* The bar: each part's share of the total. Empty parts are left out so a
          zero never shows as a sliver; with no leads at all it is one grey track. */}
      <div
        className="mt-4 flex h-2.5 gap-1 overflow-hidden rounded-full"
        role="img"
        aria-label={segments.map((segment) => `${segment.label} ${segment.count}`).join(", ")}
      >
        {total > 0 ? (
          shown.map((segment) => (
            <div
              key={segment.key}
              className={`${segment.dot} h-full rounded-full`}
              style={{ flexGrow: segment.count, flexBasis: 0 }}
              title={`${segment.label}: ${segment.count}`}
            />
          ))
        ) : (
          <div className="h-full w-full rounded-full bg-gray-100 dark:bg-gray-800" />
        )}
      </div>

      <div className={`mt-4 grid gap-3 ${columns}`}>
        {segments.map((segment) => (
          <button
            key={segment.key}
            type="button"
            onClick={segment.onClick}
            aria-pressed={segment.active}
            title={segment.title}
            className={`rounded-xl border p-3 text-left transition ${
              segment.active
                ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                : "border-gray-200 hover:border-brand-300 dark:border-gray-800"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${segment.dot}`} />
              {segment.label}
            </div>
            <div className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white/90">
              {segment.count}
            </div>
            <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">
              {segment.hint}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
