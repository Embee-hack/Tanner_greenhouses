import FarmArt from '@/components/shared/FarmArt';
import { ArrowUpRight, Sprout } from 'lucide-react';
import { Link } from 'react-router-dom';
import StatusBadge from '@/components/shared/StatusBadge';
export default function GreenhouseTile({ greenhouse, metrics }) {
  return <Link to={`/GreenhouseDetail?id=${greenhouse.id}`} className="block rounded-xl border bg-card p-4 hover:border-primary/60 transition-colors focus-visible:ring-2">
    <div className="flex items-center justify-between gap-3"><div><p className="font-semibold text-base">{greenhouse.code}</p><p className="text-sm text-muted-foreground">{greenhouse.name || 'Greenhouse'}</p></div><ArrowUpRight aria-hidden="true" className="w-5 h-5 text-muted-foreground" /></div>
    <FarmArt className="h-28 w-full text-primary/70 my-2" />
    <div className="mt-4"><StatusBadge status={greenhouse.status} /></div>
    <dl className="grid grid-cols-2 gap-3 mt-5"><div><dt className="text-xs text-muted-foreground flex items-center gap-1"><Sprout className="w-3.5 h-3.5" />Active plants</dt><dd className="text-xl font-semibold mt-1 tabular-nums">{metrics?.active_plants?.toLocaleString() ?? '—'}</dd></div><div><dt className="text-xs text-muted-foreground">Active-cycle kg / plant</dt><dd className="text-xl font-semibold mt-1 tabular-nums">{metrics?.yield_per_plant?.toFixed(2) ?? '—'}</dd></div></dl>
    <p className="text-xs text-muted-foreground border-t pt-3 mt-4">{metrics?.plant_source || 'No current plant count'}</p>
  </Link>;
}
