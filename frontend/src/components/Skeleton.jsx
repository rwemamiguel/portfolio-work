// Reusable skeleton shimmer blocks. Every loading state renders layout-shaped placeholders
// instead of plain "Loading..." copy, and announces the state once to assistive tech.

export function Skeleton({ className = '', style }) {
  return <span aria-hidden="true" style={style} className={'skeleton ' + className} />;
}

export function SkeletonText({ lines = 3, className = '' }) {
  const widths = ['w-full', 'w-11/12', 'w-4/5', 'w-2/3'];
  return (
    <span aria-hidden="true" className={'block space-y-2.5 ' + className}>
      {Array.from({ length: lines }).map(function (_, index) {
        return <Skeleton key={index} className={'h-3 ' + widths[index % widths.length]} />;
      })}
    </span>
  );
}

export function BlogGridSkeleton({ count = 4 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading articles" className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
      <span className="sr-only">Loading articles...</span>
      {Array.from({ length: count }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="overflow-hidden rounded-3xl border border-secondgrey/80 bg-surface-1 shadow-card">
            <Skeleton className="h-44 w-full" />
            <div className="space-y-4 p-6">
              <Skeleton className="skeleton-pill h-3 w-28" />
              <Skeleton className="h-6 w-4/5" />
              <SkeletonText lines={2} />
              <div className="flex items-center justify-between pt-1">
                <Skeleton className="skeleton-pill h-5 w-16" />
                <Skeleton className="h-4 w-14" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BlogArticleSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading article" className="animate-enter-soft">
      <span className="sr-only">Loading article...</span>
      <div aria-hidden="true">
        <Skeleton className="skeleton-pill h-3 w-40" />
        <Skeleton className="mt-5 h-11 w-11/12" />
        <Skeleton className="mt-3 h-11 w-3/5" />
        <div className="mt-6 space-y-2.5">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-5/6" />
        </div>
        <div className="mt-5 flex gap-2">
          <Skeleton className="skeleton-pill h-6 w-16" />
          <Skeleton className="skeleton-pill h-6 w-20" />
          <Skeleton className="skeleton-pill h-6 w-14" />
        </div>
        <Skeleton className="mt-9 h-64 w-full rounded-3xl sm:h-80" />
        <div className="mt-10 space-y-3">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="mt-7 h-7 w-1/3" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-10/12" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function ResourceListSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading items" className="panel overflow-hidden">
      <span className="sr-only">Loading...</span>
      {Array.from({ length: rows }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="flex items-center gap-4 border-b border-secondgrey/70 px-5 py-4 last:border-b-0">
            <Skeleton className="skeleton-pill h-5 w-6" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <div className="hidden gap-2 sm:flex">
              <Skeleton className="skeleton-pill h-6 w-14" />
              <Skeleton className="skeleton-pill h-6 w-14" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function FormSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading settings" className="panel space-y-5 p-6">
      <span className="sr-only">Loading settings...</span>
      <div aria-hidden="true" className="flex items-center justify-between">
        <Skeleton className="skeleton-pill h-5 w-32" />
        <Skeleton className="h-4 w-16" />
      </div>
      {Array.from({ length: rows }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className={'grid gap-5 sm:grid-cols-2'}>
            <div className={'space-y-2 ' + (index % 3 === 0 ? 'sm:col-span-2' : '')}>
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-11 w-full" />
            </div>
            {index % 3 !== 0 && (
              <div className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-11 w-full" />
              </div>
            )}
          </div>
        );
      })}
      <Skeleton className="skeleton-pill h-10 w-32" />
    </div>
  );
}

export function InboxListSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading messages" className="divide-y divide-secondgrey/70">
      <span className="sr-only">Loading messages...</span>
      {Array.from({ length: rows }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="space-y-2.5 px-4 py-4">
            <div className="flex items-center gap-2">
              <Skeleton className="skeleton-pill h-2 w-2" />
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="ml-auto h-2.5 w-14" />
            </div>
            <Skeleton className="h-3 w-4/5" />
            <div className="flex gap-1.5">
              <Skeleton className="skeleton-pill h-4 w-16" />
              <Skeleton className="skeleton-pill h-4 w-12" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ConversationsSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading conversations" className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <span className="sr-only">Loading conversations...</span>
      <div aria-hidden="true" className="panel overflow-hidden">
        {Array.from({ length: 5 }).map(function (_, index) {
          return (
            <div key={index} className="space-y-2 border-b border-secondgrey/70 px-4 py-4 last:border-b-0">
              <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="ml-auto h-2.5 w-12" />
              </div>
              <Skeleton className="h-3 w-4/5" />
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" className="panel flex h-[65vh] min-h-[420px] flex-col">
        <div className="flex items-center justify-between border-b border-secondgrey/70 px-5 py-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="skeleton-pill h-7 w-24" />
        </div>
        <div className="flex-1 space-y-4 p-5">
          <div className="flex justify-start"><Skeleton className="h-12 w-2/5 rounded-2xl" /></div>
          <div className="flex justify-end"><Skeleton className="h-10 w-1/3 rounded-2xl" /></div>
          <div className="flex justify-start"><Skeleton className="h-16 w-1/2 rounded-2xl" /></div>
          <div className="flex justify-end"><Skeleton className="h-10 w-1/4 rounded-2xl" /></div>
        </div>
        <div className="flex gap-2 border-t border-secondgrey/70 p-4">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading appointments" className="panel overflow-hidden">
      <span className="sr-only">Loading appointments...</span>
      <div aria-hidden="true" className="flex items-center gap-6 border-b border-secondgrey/70 bg-white/[0.03] px-4 py-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="hidden h-3 w-24 sm:block" />
        <Skeleton className="ml-auto hidden h-3 w-16 sm:block" />
      </div>
      {Array.from({ length: rows }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="flex items-center gap-6 border-b border-secondgrey/70 px-4 py-4 last:border-b-0">
            <div className="w-32 shrink-0 space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-2.5 w-20" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-2.5 w-3/5" />
            </div>
            <Skeleton className="hidden h-3.5 w-24 sm:block" />
            <Skeleton className="skeleton-pill h-6 w-20 shrink-0" />
          </div>
        );
      })}
    </div>
  );
}

export function MediaGridSkeleton({ count = 6 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading media" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <span className="sr-only">Loading media...</span>
      {Array.from({ length: count }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1 shadow-card">
            <Skeleton className="aspect-video w-full" />
            <div className="space-y-2.5 p-4">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-3.5 w-3/5" />
                <Skeleton className="skeleton-pill h-5 w-12" />
              </div>
              <Skeleton className="h-2.5 w-4/5" />
              <Skeleton className="h-2.5 w-2/3" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="skeleton-pill h-7 w-20" />
                <Skeleton className="skeleton-pill h-7 w-14" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NotificationsSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading notifications" className="panel overflow-hidden">
      <span className="sr-only">Loading notifications...</span>
      {Array.from({ length: rows }).map(function (_, index) {
        return (
          <div key={index} aria-hidden="true" className="flex items-start gap-3 border-b border-secondgrey/70 px-5 py-4 last:border-b-0">
            <Skeleton className="skeleton-pill mt-1.5 h-2 w-2" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center gap-2">
                <Skeleton className="skeleton-pill h-5 w-24" />
                <Skeleton className="h-3.5 w-2/5" />
              </div>
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-2.5 w-24" />
            </div>
            <div className="hidden shrink-0 gap-2 sm:flex">
              <Skeleton className="skeleton-pill h-7 w-20" />
              <Skeleton className="skeleton-pill h-7 w-16" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading overview" className="space-y-8">
      <span className="sr-only">Loading overview...</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map(function (_, index) {
            return (
              <div key={index} className="panel space-y-3 p-5">
                <Skeleton className="skeleton-pill h-3 w-32" />
                <Skeleton className="h-10 w-20" />
                <Skeleton className="h-3 w-40" />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map(function (_, index) {
            return (
              <div key={index} className="panel space-y-4 p-5">
                <Skeleton className="h-3 w-32" />
                <SkeletonText lines={4} />
              </div>
            );
          })}
        </div>
      </div>

      <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 9 }).map(function (_, index) {
          return (
            <div key={index} className="panel space-y-3 p-5">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="skeleton-pill h-3 w-24" />
            </div>
          );
        })}
      </div>

      <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="panel space-y-4 p-6">
          <div className="flex items-center justify-between">
            <Skeleton className="skeleton-pill h-5 w-32" />
            <Skeleton className="h-3 w-14" />
          </div>
          {Array.from({ length: 6 }).map(function (_, index) {
            return (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            );
          })}
        </div>
        <div className="space-y-4">
          <div className="panel space-y-3 p-6">
            <Skeleton className="skeleton-pill h-5 w-28" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="skeleton-pill h-8 w-28" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading analytics" className="space-y-5">
      <span className="sr-only">Loading analytics...</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="panel p-5">
          <div className="mb-4 space-y-2">
            <Skeleton className="skeleton-pill h-5 w-36" />
            <Skeleton className="h-3 w-56" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }).map(function (_, index) {
              return (
                <div key={index} className="space-y-2 rounded-xl border border-secondgrey/70 bg-surface-0/50 p-4">
                  <Skeleton className="h-7 w-16" />
                  <Skeleton className="skeleton-pill h-3 w-24" />
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 2 }).map(function (_, index) {
            return (
              <div key={index} className="panel space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <Skeleton className="skeleton-pill h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <div className="flex h-64 items-end gap-2 px-2">
                  {[42, 64, 38, 76, 54, 88, 46, 70, 58, 80, 50, 68].map(function (height, barIndex) {
                    return <Skeleton key={barIndex} className="flex-1" style={{ height: height + '%' }} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map(function (_, index) {
            return (
              <div key={index} className="panel space-y-4 p-5">
                <Skeleton className="skeleton-pill h-4 w-32" />
                <SkeletonText lines={4} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading portfolio" className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
      <span className="sr-only">Loading portfolio...</span>
      <div aria-hidden="true">
        <div className="grid grid-cols-1 items-center gap-12 py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="space-y-5">
            <Skeleton className="skeleton-pill h-8 w-48" />
            <div className="space-y-3 pt-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-14 w-4/5 rounded-2xl sm:h-16" />
              <Skeleton className="h-14 w-3/5 rounded-2xl sm:h-16" />
            </div>
            <SkeletonText lines={2} className="max-w-xl" />
            <div className="flex flex-wrap gap-3 pt-2">
              <Skeleton className="h-12 w-40 rounded-2xl" />
              <Skeleton className="h-12 w-32 rounded-2xl" />
            </div>
            <div className="grid max-w-2xl grid-cols-3 gap-3 pt-3">
              {Array.from({ length: 3 }).map(function (_, index) {
                return (
                  <div key={index} className="space-y-3 rounded-2xl border border-secondgrey/60 bg-surface-1/70 p-4">
                    <Skeleton className="h-7 w-14" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-secondgrey/70 bg-surface-1/80 shadow-card">
            <div className="flex items-center gap-2 border-b border-secondgrey/60 bg-white/[0.03] px-5 py-3.5">
              <Skeleton className="skeleton-pill h-2.5 w-2.5" />
              <Skeleton className="skeleton-pill h-2.5 w-2.5" />
              <Skeleton className="skeleton-pill h-2.5 w-2.5" />
              <Skeleton className="ml-3 h-2.5 w-28" />
            </div>
            <div className="space-y-5 p-6 sm:p-7">
              <Skeleton className="h-3 w-24" />
              <div className="space-y-3">
                <Skeleton className="h-8 w-2/3 rounded-xl" />
                <Skeleton className="skeleton-pill h-6 w-36" />
              </div>
              <div className="space-y-4 border-t border-secondgrey/60 pt-5">
                {Array.from({ length: 3 }).map(function (_, index) {
                  return (
                    <div key={index} className="flex items-center justify-between gap-4">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-3.5 w-32" />
                    </div>
                  );
                })}
              </div>
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          </div>
        </div>

        <div className="space-y-5 border-t border-secondgrey/70 py-16">
          <Skeleton className="skeleton-pill h-6 w-40" />
          <Skeleton className="h-10 w-64 rounded-2xl" />
          <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map(function (_, index) {
              return (
                <div key={index} className="overflow-hidden rounded-3xl border border-secondgrey/70 bg-surface-1/80 shadow-card">
                  <Skeleton className="h-44 w-full rounded-none" />
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-5 w-3/5" />
                    <SkeletonText lines={2} />
                    <div className="flex gap-2 pt-1">
                      <Skeleton className="skeleton-pill h-5 w-16" />
                      <Skeleton className="skeleton-pill h-5 w-20" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading calendar" className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card">
      <span className="sr-only">Loading calendar...</span>
      <div aria-hidden="true" className="grid grid-cols-7 border-b border-secondgrey/70 bg-white/[0.03]">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (day) {
          return <div key={day} className="px-2 py-2.5 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-lightgrey">{day}</div>;
        })}
      </div>
      <div aria-hidden="true" className="grid grid-cols-7">
        {Array.from({ length: 35 }).map(function (_, index) {
          return (
            <div key={index} className="min-h-[104px] space-y-2 border-b border-r border-secondgrey/60 p-2 [&:nth-child(7n)]:border-r-0">
              <Skeleton className="skeleton-pill h-5 w-5" />
              {index % 3 === 0 && <Skeleton className="h-4 w-full rounded-md" />}
              {index % 5 === 0 && <Skeleton className="h-4 w-4/5 rounded-md" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LiveSummarySkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="panel space-y-4 p-5">
        <Skeleton className="h-3 w-40" />
        <div className="flex h-24 items-end gap-1.5">
          {[34, 52, 40, 72, 58, 84, 46, 66, 50, 78, 60, 70, 48, 82].map(function (height, index) {
            return <Skeleton key={index} className="flex-1" style={{ height: height + '%' }} />;
          })}
        </div>
      </div>
      {Array.from({ length: 2 }).map(function (_, index) {
        return (
          <div key={index} className="panel space-y-4 p-5">
            <Skeleton className="h-3 w-32" />
            <SkeletonText lines={4} />
          </div>
        );
      })}
    </div>
  );
}
