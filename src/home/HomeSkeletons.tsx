/**
 * Layout-matched loading skeletons for data-dependent Home Screen sections.
 * Shown only while data is genuinely loading (never with artificial delays).
 * Uses subtle opacity pulsing that respects prefers-reduced-motion.
 */

export function SalesSummarySkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading today's sales summary"
      data-testid="summary-skeleton"
      className="flex flex-col gap-4 rounded-lg border border-edge-subtle bg-surface p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="h-4 w-20 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
          <div className="h-8 w-32 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none sm:h-9 sm:w-36" />
        </div>
        <div className="h-6 w-16 animate-pulse rounded-full bg-bg-subtle motion-reduce:animate-none" />
      </div>

      <div aria-hidden="true" className="h-px w-full bg-edge-subtle" />

      <div className="flex items-start gap-x-2 sm:gap-x-4">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="flex flex-1 basis-[30%] flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-6 animate-pulse rounded-md bg-bg-subtle motion-reduce:animate-none" />
              <div className="h-3.5 w-10 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
            </div>
            <div className="h-5 w-16 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LowStockAlertsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading low stock alerts"
      data-testid="low-stock-skeleton"
      className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex min-h-[68px] items-center gap-3 px-3.5 py-2.5 sm:px-4"
        >
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-bg-subtle motion-reduce:animate-none" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-3/4 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
            <div className="h-3 w-16 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
          </div>
          <div className="h-5 w-20 shrink-0 animate-pulse rounded-full bg-bg-subtle motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function RecentTransactionsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading recent transactions"
      data-testid="recent-transactions-skeleton"
      className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex min-h-[68px] items-center gap-3 px-3.5 py-2.5 sm:px-4"
        >
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-bg-subtle motion-reduce:animate-none" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <div className="h-4 w-16 animate-pulse rounded bg-bg-subtle motion-reduce:animate-none" />
            <div className="h-4 w-12 animate-pulse rounded-full bg-bg-subtle motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  );
}
