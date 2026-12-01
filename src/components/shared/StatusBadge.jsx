import { CheckCircle2, Circle, Clock3, Info, AlertTriangle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { normalizeStatus, statusTone } from '@/lib/statusTone';
const labels = { treated:'In progress', in_progress:'In progress', off_day:'Off day' };
export default function StatusBadge({ status, size = 'sm' }) {
  const value = normalizeStatus(status), tone = statusTone(value);
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'danger' ? (['critical','high','urgent','open','out_of_stock'].includes(value)?AlertTriangle:XCircle) : tone === 'warning' ? AlertTriangle : tone === 'info' ? (['in_progress','planned','scheduled','investigating','monitoring','treated'].includes(value)?Clock3:Info) : Circle;
  return <span data-tone={tone} className={cn('status-badge inline-flex items-center gap-1.5 rounded-md border font-semibold capitalize whitespace-nowrap',size === 'sm' ? 'text-xs px-2 py-1' : 'text-sm px-3 py-1.5')}><Icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />{labels[value] || value.replaceAll('_',' ') || 'Not recorded'}</span>;
}
