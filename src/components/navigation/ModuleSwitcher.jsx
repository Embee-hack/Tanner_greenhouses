import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { moduleList, moduleRegistry } from '@/lib/modules';
export default function ModuleSwitcher({ moduleKey = 'greenhouse' }) {
  const active = moduleRegistry[moduleKey];
  return <DropdownMenu.Root><DropdownMenu.Trigger className="module-switcher w-full flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-3 text-left" aria-label={`Switch farm section. Current: ${active.shortLabel}`}>
    <active.icon className="h-5 w-5 text-primary shrink-0" /><span className="module-switcher-copy"><span className="module-switcher-caption">Workspace</span><span className="module-switcher-name">{active.shortLabel}</span></span><ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
  </DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="start" sideOffset={8} className="z-[70] min-w-60 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg">{moduleList.map(m => <DropdownMenu.Item key={m.key} asChild><Link to={m.openPath} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm outline-none focus:bg-muted" aria-current={m.key === moduleKey ? 'true' : undefined}><m.icon className="h-4 w-4" />{m.shortLabel}<span className="ml-auto text-xs text-muted-foreground">{m.key === moduleKey ? 'Current' : 'Open'}</span></Link></DropdownMenu.Item>)}<DropdownMenu.Separator className="h-px bg-border my-1" /><DropdownMenu.Item asChild><Link to="/modules" className="block rounded-lg p-3 text-sm outline-none focus:bg-muted">All farm sections</Link></DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>;
}
