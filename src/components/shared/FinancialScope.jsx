import { useCurrency } from './CurrencyProvider';
import { reconcileSales } from '@/lib/greenhouseMetrics';
export default function FinancialScope({ sales = [], harvests = [], compact = false }) {
  const { fmt } = useCurrency();
  const summary = reconcileSales(sales,harvests);
  const known = sales.filter(s=>s.amount_paid!=null), received=known.reduce((sum,s)=>sum+Number(s.amount_paid),0);
  return <details className="rounded-xl border bg-card px-4 py-3 text-sm"><summary className="cursor-pointer font-medium text-muted-foreground">Reporting scope & settlement · {sales.length} sales records</summary><div className="pt-3 space-y-2 text-muted-foreground">
    <p>Recorded sale value {fmt(summary.total)} · recorded receipts {fmt(received)}. {sales.length-known.length} records have no verified paid amount. Sale value includes credit sales.</p>
    {!compact&&<p>Linked to loaded harvests: {fmt(summary.linked)} ({summary.linked_count} records). Independent sales: {fmt(summary.independent)} ({summary.independent_count}). {summary.unmatched_count>0&&`Harvest outside this scope: ${fmt(summary.unmatched)} (${summary.unmatched_count}).`} Harvest revenue is not added again.</p>}
    <p>Costs follow recorded expenses. House/flock/animal margins exclude unallocated shared costs. Feed-log cost estimates are not added to expense totals.</p>
  </div></details>;
}
