export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-md bg-white/[0.07] motion-safe:animate-pulse ${className}`} />
}

export function TableSkeleton({ columns = 5, rows = 5, label = 'Carregando dados' }: {
  columns?: number
  rows?: number
  label?: string
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="p-4">
      <div aria-hidden="true">
        {Array.from({ length: rows + 1 }, (_, row) => (
          <div key={row} className="grid gap-4 border-b border-white/5 py-4 last:border-0" style={{ gridTemplateColumns: `minmax(0, 2fr) repeat(${columns - 1}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }, (_, column) => <SkeletonBlock key={column} className={`h-3.5 ${column === 0 ? 'w-3/4' : 'w-full max-w-20'}`} />)}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ListSkeleton({ label = 'Carregando dados', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="flex flex-col gap-4 p-3">
      {Array.from({ length: rows }, (_, row) => <div key={row} aria-hidden="true" className="flex flex-col gap-2"><SkeletonBlock className="h-3.5 w-3/4 max-w-64" /><SkeletonBlock className="h-3 w-1/3 max-w-32" /></div>)}
    </div>
  )
}

function MetricPlaceholders() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
      {['Faturamento', 'Despesas', 'Lucro estimado', 'Margem média'].map(label => (
        <div key={label} className="rounded-xl border border-white/10 bg-[#0d0f18] p-4">
          <p className="mb-2 text-xs text-white/40">{label}</p>
          <SkeletonBlock className="h-7 w-3/4 max-w-32" />
        </div>
      ))}
    </div>
  )
}

function ChartPlaceholder() {
  return (
    <div aria-hidden="true" className="rounded-xl border border-white/10 bg-[#0d0f18] p-4">
      <SkeletonBlock className="mb-4 h-4 w-2/3 max-w-80" />
      <div className="flex h-[244px] items-end gap-4 border-b border-white/5 px-4 pb-4">
        {[42, 68, 56, 80, 62, 38].map((height, index) => <div key={index} className="flex flex-1 items-end gap-1.5" style={{ height: `${height}%` }}><SkeletonBlock className="h-full flex-1 rounded-b-none" /><SkeletonBlock className="h-3/4 flex-1 rounded-b-none" /></div>)}
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando dashboard" aria-busy="true" className="flex flex-col gap-6">
      <div><h1 className="text-lg font-medium text-white">Dashboard</h1><p className="mt-0.5 text-sm text-white/30">Mês atual</p></div>
      <MetricPlaceholders />
      <div aria-hidden="true" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {['Saldo do mês', 'Caixa total acumulado'].map(label => <div key={label} className="rounded-xl border border-white/10 bg-[#0d0f18] p-4"><p className="mb-2 text-xs text-white/40">{label}</p><SkeletonBlock className="h-8 w-40 max-w-full" /><SkeletonBlock className="mt-2 h-3 w-32" /></div>)}
      </div>
      <ChartPlaceholder />
      <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1].map(column => <div key={column} className="rounded-xl border border-white/10 bg-[#0d0f18] p-4"><SkeletonBlock className="mb-4 h-4 w-32" />{[0, 1, 2].map(row => <SkeletonBlock key={row} className="my-4 h-5 w-3/4" />)}</div>)}
      </div>
    </div>
  )
}

export function ReportSkeleton() {
  return <div role="status" aria-label="Carregando relatório" aria-busy="true" className="flex flex-col gap-6"><MetricPlaceholders /><div className="grid grid-cols-1 gap-4 lg:grid-cols-2"><ChartPlaceholder /><ChartPlaceholder /></div></div>
}
