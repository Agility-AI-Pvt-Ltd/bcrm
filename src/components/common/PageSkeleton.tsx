/** Grey blocks in the shape of a page, shown while the real one is on its way. */

const block = "animate-pulse rounded-lg bg-gray-200 dark:bg-white/[0.06]";
const card =
  "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6";

/** A few text-height bars, for a list or table still loading inside a card. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="mt-4 space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={`h-10 ${block}`} />
      ))}
    </div>
  );
}

export function SkeletonTiles({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`h-16 ${block}`} />
      ))}
    </div>
  );
}

export default function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-5">
      <div className={card}>
        <div className={`h-6 w-48 max-w-full ${block}`} />
        <div className={`mt-3 h-4 w-96 max-w-full ${block}`} />
        <SkeletonTiles />
      </div>
      <div className={card}>
        <div className={`h-6 w-40 max-w-full ${block}`} />
        <div aria-hidden="true" className="mt-4 space-y-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={`h-10 ${block}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
