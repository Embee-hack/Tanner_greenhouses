import { useLocation } from 'react-router-dom';
import { Children, isValidElement } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getWorkspacePage } from '@/components/workspaces/config';
const actionText = node => Children.toArray(node).map(child=>isValidElement(child)?actionText(child.props.children):String(child||'')).join(' ');
export default function PageHeader({ title, subtitle, actions, loading = false }) {
  const { pathname }=useLocation();
  const design=getWorkspacePage(pathname);
  const exportable=design && !['settings','calendar','compare','activity','estate'].includes(design.kind);
  return <div className="page-header flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-6">
    <div className="min-w-0">{design&&<span className="page-eyebrow">{design.eyebrow}</span>}<h1 className="text-2xl md:text-[max(1.875rem,var(--reading-font-min,0rem))] leading-tight font-bold text-foreground tracking-tight">{design?.title||title}</h1>{(subtitle||design?.subtitle)&&<p className="text-[max(0.8125rem,var(--reading-font-min,0rem))] text-muted-foreground mt-2 max-w-3xl leading-relaxed">{loading ? 'Loading records…' : design?.subtitle||subtitle}</p>}</div>
    {(actions||exportable)&&<div className="flex gap-2 flex-wrap shrink-0 max-w-full">{exportable&&!/export/i.test(actionText(actions))&&<Button variant="outline" size="sm" onClick={()=>window.dispatchEvent(new Event('tanner:export-workspace'))}><Download className="w-4 h-4" />Export</Button>}{actions}</div>}
  </div>;
}
