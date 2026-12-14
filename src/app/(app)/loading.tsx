import { Skeleton } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page"
      className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-8"
    >
      {/* Header skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-36 rounded-pill" />
          <Skeleton className="h-7 w-64 rounded-control" />
          <Skeleton className="h-4 w-80 max-w-full rounded-control" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-[38px] w-28 rounded-control" />
          <Skeleton className="h-[38px] w-32 rounded-control" />
        </div>
      </div>

      {/* KPI row skeleton */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="surface-card space-y-4 rounded-card border border-border-subtle p-6"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24 rounded-control" />
              <Skeleton className="h-8 w-8 rounded-control" />
            </div>
            <Skeleton className="h-8 w-20 rounded-control" />
            <Skeleton className="h-5 w-32 rounded-pill" />
          </div>
        ))}
      </div>

      {/* Content cards skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="surface-card space-y-4 rounded-card border border-border-subtle p-6 lg:col-span-7">
          <Skeleton className="h-5 w-40 rounded-control" />
          <Skeleton className="h-16 w-full rounded-control" />
          <Skeleton className="h-16 w-full rounded-control" />
          <Skeleton className="h-16 w-full rounded-control" />
        </div>
        <div className="surface-card space-y-4 rounded-card border border-border-subtle p-6 lg:col-span-5">
          <Skeleton className="h-5 w-44 rounded-control" />
          <Skeleton className="h-44 w-full rounded-control" />
        </div>
      </div>
    </div>
  );
}
