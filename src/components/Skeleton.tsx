import { cls } from '../lib/ui';

/** A grey placeholder block shown while something loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cls('animate-pulse rounded-2xl bg-stone-200/70', className)} />;
}

/** Stand-ins for the summary card and the lists, while a period's entries load. */
export function PeriodSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <Skeleton className="h-40" />
      <Skeleton className="h-24" />
      <Skeleton className="h-48" />
    </div>
  );
}

/** The dashboard's first page (the big add form), shown while the budget loads for the first time. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex h-full max-w-md flex-col gap-4 px-4 pt-3">
      <div className="flex justify-between">
        <Skeleton className="h-5 w-32 rounded-lg" />
        <Skeleton className="h-8 w-24 rounded-lg" />
      </div>
      <Skeleton className="h-6 rounded-lg" />
      <Skeleton className="h-[26rem]" />
    </div>
  );
}
