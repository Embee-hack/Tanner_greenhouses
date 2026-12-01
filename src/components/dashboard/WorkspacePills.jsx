import { Link } from 'react-router-dom';
import { moduleList } from '@/lib/modules';
import { cn } from '@/lib/utils';
export default function WorkspacePills({ active }) {
  if (moduleList.length === 1) return null;
  return <nav aria-label="Farm sections" className="flex flex-wrap gap-2">{moduleList.map(module=><Link key={module.key} to={module.openPath} aria-current={active===module.key?'page':undefined} className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium',active===module.key?'bg-primary text-primary-foreground border-primary':'bg-card text-muted-foreground hover:border-primary/40')}><module.icon className="w-4 h-4" />{module.shortLabel}</Link>)}</nav>;
}
