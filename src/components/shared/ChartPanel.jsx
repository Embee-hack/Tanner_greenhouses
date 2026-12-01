import { displayDateField } from '@/lib/farmDate';
import { monthTick } from '@/lib/chartFormatting';
import { Children, isValidElement } from 'react';
const hasDataset = node => isValidElement(node) && ((/(Chart|Pie|Scatter)$/.test(node.type?.displayName || '') && Array.isArray(node.props.data)) || Children.toArray(node.props.children).some(hasDataset));
const collect = node => {
  if (!isValidElement(node)) return [];
  if (/(Chart|Pie|Scatter)$/.test(node.type?.displayName || '') && Array.isArray(node.props.data)) return node.props.data;
  return Children.toArray(node.props.children).flatMap(collect);
};
export function ChartData({ title = 'Chart', subtitle, children, data, loading = false, emptyMessage = 'No records in this period. Missing observations are left blank.' }) {
  if (loading) return <div role="status" aria-label={`Loading ${title}`} className="h-48 bg-muted animate-pulse rounded-lg"><span className="sr-only">Loading chart or records…</span></div>;
  if (data === undefined && !Children.toArray(children).some(hasDataset)) return children;
  const rows = data || Children.toArray(children).flatMap(collect);
  const keys = [...new Set(rows.flatMap(row=>Object.keys(row)))].filter(key=>rows.some(row=>row[key] != null && typeof row[key] !== 'object'));
  const observed = rows.some(row=>Object.values(row).some(value=>typeof value==='number'));
  return <>
    {!observed?<p className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">{emptyMessage}</p>:<div role="img" aria-label={`${title}${subtitle ? `. ${subtitle}` : ''}. Exact values are available in the data table below.`} className="min-w-0">{children}</div>}
    {rows.length>0&&<details className="mt-4 border-t pt-3"><summary className="cursor-pointer text-sm font-medium text-primary">View chart data · {rows.length} periods or records</summary><div tabIndex={0} role="region" aria-label={`${title} data table`} className="overflow-auto max-h-72 mt-3"><table className="w-full text-sm"><thead><tr>{keys.map(key=><th scope="col" key={key} className="text-left p-2 font-medium text-muted-foreground capitalize">{key.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i} className="border-t">{keys.map(key=><td className="p-2 tabular-nums" key={key}>{(key === 'month' ? monthTick(row[key]) : displayDateField(key, row[key])) ?? 'No observation'}</td>)}</tr>)}</tbody></table></div></details>}
  </>;
}
export default function ChartPanel({ title, subtitle, children, ...props }) {
  return <section className="bg-card rounded-xl border p-4 sm:p-5 min-w-0"><div className="mb-4"><h2 className="font-semibold text-base">{title}</h2>{subtitle&&<p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}</div><ChartData title={title} subtitle={subtitle} {...props}>{children}</ChartData></section>;
}
