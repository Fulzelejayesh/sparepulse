function Shimmer({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
    />
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/75 dark:border-slate-800 ${className}`}
    >
      {children}
    </div>
  );
}

export function HeaderSkeleton({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div className="space-y-2.5">
        <Shimmer className="h-9 w-48" />
        <Shimmer className="h-3.5 w-64 opacity-70" />
      </div>
      {withAction && <Shimmer className="h-9 w-28" />}
    </div>
  );
}

export function CustomerOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Embedded search hero */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Shimmer className="h-6 w-56" />
              <Shimmer className="h-7 w-28" />
            </div>
            <div className="flex items-center gap-2 p-1.5 pl-4 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D]">
              <Shimmer className="w-4 h-4 shrink-0" />
              <Shimmer className="h-4 flex-1 max-w-xs" />
              <Shimmer className="h-8 w-20 ml-auto" />
            </div>
          </Card>

          {/* 3 KPI tiles */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="p-4 sm:p-5 space-y-3">
                <Shimmer className="w-5 h-5" />
                <Shimmer className="h-7 w-14" />
                <Shimmer className="h-3 w-16 opacity-70" />
              </Card>
            ))}
          </div>

          {/* Machine rows */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Shimmer className="h-5 w-24" />
              <Shimmer className="h-3.5 w-16 opacity-70" />
            </div>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-[#F4F6F9]/85 dark:bg-[#1C222D]/70 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="space-y-1.5 flex-1">
                  <Shimmer className="h-4 w-44" />
                  <Shimmer className="h-3 w-32 opacity-70" />
                </div>
                <Shimmer className="h-6 w-20 shrink-0" />
              </div>
            ))}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-3.5">
            <Shimmer className="h-5 w-24" />
            {[0, 1].map((i) => (
              <div key={i} className="flex items-start gap-2.5">
                <Shimmer className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1.5 flex-1">
                  <Shimmer className="h-3.5 w-36" />
                  <Shimmer className="h-3 w-20 opacity-70" />
                </div>
              </div>
            ))}
          </Card>
          <Card className="p-5 space-y-3.5">
            <div className="flex justify-between">
              <Shimmer className="h-5 w-28" />
              <Shimmer className="h-3.5 w-10 opacity-70" />
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <Shimmer className="h-3.5 w-32" />
                <Shimmer className="h-5 w-16" />
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

export function VendorOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <Shimmer className="h-3 w-20 opacity-70" />
              <Shimmer className="h-8 w-36" />
              <Shimmer className="h-3 w-44 opacity-70" />
            </div>
            <Shimmer className="h-10 w-44" />
          </Card>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="p-4 sm:p-5 space-y-3">
                <Shimmer className="w-5 h-5" />
                <Shimmer className="h-7 w-12" />
                <Shimmer className="h-3 w-16 opacity-70" />
              </Card>
            ))}
          </div>

          {/* Analytics category bars */}
          <Card className="p-5 space-y-4">
            <div className="flex justify-between">
              <Shimmer className="h-5 w-32" />
              <Shimmer className="h-3.5 w-16 opacity-70" />
            </div>
            {[82, 58, 40, 26].map((pct, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between">
                  <Shimmer className="h-3 w-16" />
                  <Shimmer className="h-3 w-12 opacity-70" />
                </div>
                <div className="h-2 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-3">
            <Shimmer className="h-5 w-24" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <Shimmer className="h-3.5 w-36" />
                <Shimmer className="h-5 w-14" />
              </div>
            ))}
          </Card>
          <Card className="p-5 space-y-3">
            <Shimmer className="h-5 w-28" />
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <Shimmer className="w-4 h-4 shrink-0" />
                <div className="space-y-1 flex-1">
                  <Shimmer className="h-3.5 w-32" />
                  <Shimmer className="h-3 w-16 opacity-70" />
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

export function MachinesSkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton withAction />
      <Shimmer className="h-10 w-full max-w-md" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Card
            key={i}
            className="p-5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center gap-2">
                <Shimmer className="h-4 w-24" />
                <Shimmer className="h-5 w-20" />
              </div>
              <Shimmer className="h-5 w-44" />
              <Shimmer className="h-3 w-32 opacity-70" />
              <div className="flex gap-2 pt-1">
                <Shimmer className="h-8 w-20" />
                <Shimmer className="h-8 w-16" />
              </div>
            </div>
            <div className="w-24 h-24 sm:w-20 sm:h-20 rounded-2xl bg-slate-200/75 dark:bg-slate-800 animate-pulse shrink-0 self-start sm:self-center" />
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ScanSkeleton() {
  return (
    <div className="w-full max-w-md mx-auto pt-2 sm:pt-6">
      <div className="relative w-full aspect-square rounded-3xl bg-slate-900/90 dark:bg-[#12161F] animate-pulse flex items-center justify-center">
        <div className="w-[62%] h-[62%] rounded-2xl border-2 border-dashed border-slate-600/70" />
        <div className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-slate-800" />
      </div>
    </div>
  );
}

export function InventorySkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton />
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Shimmer className="h-5 w-36" />
            <Shimmer className="h-3 w-44 opacity-70" />
          </div>
          <div className="flex gap-2">
            <Shimmer className="h-8 w-36" />
            <Shimmer className="h-8 w-24" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Shimmer className="h-10 flex-1" />
          <Shimmer className="h-10 w-36" />
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-[#F4F6F9]/85 dark:bg-[#1C222D]/75 px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Shimmer className="h-4 w-12 shrink-0" />
                <div className="w-1 h-8 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Shimmer className="h-4 w-52 max-w-full" />
                  <Shimmer className="h-3 w-36 max-w-full opacity-70" />
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <Shimmer className="h-6 w-14" />
                <Shimmer className="h-7 w-14" />
                <Shimmer className="h-7 w-7" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function ImportSkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton withAction />
      <Card className="p-10 flex flex-col items-center gap-3 border-dashed">
        <Shimmer className="w-12 h-12 rounded-2xl" />
        <Shimmer className="h-5 w-44" />
        <Shimmer className="h-3.5 w-64 opacity-70" />
        <Shimmer className="h-10 w-32 mt-1" />
      </Card>
    </div>
  );
}

export function ListCardsSkeleton({ withTabs = false }: { withTabs?: boolean }) {
  return (
    <div className="space-y-6">
      <HeaderSkeleton />
      {withTabs && <Shimmer className="h-10 w-72" />}
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <Shimmer className="h-4 w-20" />
                <Shimmer className="h-5 w-20" />
              </div>
              <Shimmer className="h-5 w-56 max-w-full" />
              <Shimmer className="h-3 w-40 opacity-70" />
            </div>
            <div className="flex gap-2 shrink-0">
              <Shimmer className="h-8 w-20" />
              <Shimmer className="h-8 w-20" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <HeaderSkeleton />
      <Card className="max-w-lg p-6 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-1.5">
            <Shimmer className="h-3 w-24 opacity-70" />
            <Shimmer className="h-10 w-full rounded-2xl" />
          </div>
        ))}
        <Shimmer className="h-9 w-32 mt-2" />
      </Card>
    </div>
  );
}
