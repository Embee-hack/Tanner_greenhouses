import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
export default function StatCard({ title, value, subtitle, trend, trendLabel, icon: Icon, color = 'primary', loading, unavailable = false }) {
  const tone = unavailable ? 'neutral' : ['danger','warning','success'].includes(color) ? color : 'info';
  return <article data-tone={tone} aria-label={title} aria-busy={loading || undefined} className="farm-stat rounded-xl border bg-card p-4 sm:p-5 min-w-0">
    <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-muted-foreground">{title}</p>{Icon && <Icon aria-hidden="true" className="stat-icon w-5 h-5 shrink-0" />}</div>
    {loading ? <div role="status" className="mt-4 h-9 w-28 animate-pulse bg-muted rounded"><span className="sr-only">Loading {title}</span></div> : <><div className="stat-value mt-3 text-2xl sm:text-[max(1.875rem,var(--reading-font-min,0rem))] font-bold tracking-tight tabular-nums break-words">{unavailable ? 'Unavailable' : value ?? 'Unavailable'}</div>{(subtitle || unavailable) && <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{unavailable ? "Refresh to verify this figure" : subtitle}</p>}{trend != null && <p className={cn('flex items-center gap-1.5 text-sm mt-3',trend >= 0 ? 'text-success' : 'text-danger')}>{trend >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}{Math.abs(trend).toFixed(1)}% {trendLabel}</p>}</>}
  </article>;
}
