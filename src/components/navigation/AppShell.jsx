import { farmHome, livestockEnabled } from '@/lib/farmAvailability.js';
import { useLocation } from 'react-router-dom';
import { getWorkspacePage } from '@/components/workspaces/config';
import { farmToday, farmDateLabel } from '@/lib/farmDate';
import { useWorkspacePreferences } from '@/lib/workspacePreferences';
import { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X, ChevronRight } from 'lucide-react';
import ModuleSwitcher from './ModuleSwitcher';
import HeaderControls from './HeaderControls';
import WorkspaceSearch from './WorkspaceSearch';
import PageHelp from '@/components/shared/PageHelp';
import { moduleRegistry } from '@/lib/modules';
import { cn } from '@/lib/utils';
export default function AppShell({ moduleKey, pageName, navigation, footer, children }) {
  const [open,setOpen] = useState(false), [help,setHelp] = useState(false);
  useLayoutEffect(() => {
    document.documentElement.dataset.farmModule = moduleKey;
    return () => { delete document.documentElement.dataset.farmModule; };
  }, [moduleKey]);
  const preferences = useWorkspacePreferences();
  const module = moduleRegistry[moduleKey];
  const { pathname }=useLocation();
  const label = getWorkspacePage(pathname)?.title || String(pageName || 'Overview').replace(/([a-z])([A-Z])/g,'$1 $2').replace('Dashboard','Overview');
  const sidebar = close => <>
    <div className="sidebar-brand-header"><Link to={farmHome} className="tanner-brand flex flex-1 items-center gap-2.5"><span className="brand-mark"><module.icon className="h-6 w-6" /></span><span className="brand-copy"><strong>Tanner</strong><small>{livestockEnabled ? 'Farm operations' : 'Greenhouse'}</small></span></Link>{close && <button onClick={close} aria-label="Close navigation" className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-muted"><X className="h-5 w-5" /></button>}</div>
    {livestockEnabled && <div className="sidebar-workspace"><ModuleSwitcher moduleKey={moduleKey} /></div>}
    <nav aria-label={`${module.shortLabel} navigation`} className="flex-1 overflow-y-auto pb-5 space-y-1"><p className="nav-caption">{moduleKey === 'greenhouse' ? 'Crop' : moduleKey === 'goats' ? 'Herd' : 'Poultry'} operations</p>{navigation(() => setOpen(false))}</nav>
    <div className="sidebar-profile"><span className="sidebar-avatar" aria-hidden="true">{preferences.farmName?.trim().slice(0,1) || 'T'}</span><p className="sidebar-farm-name" title={preferences.farmName}>{preferences.farmName}</p><div className="sidebar-farm-context"><span>{preferences.location}</span><span>{preferences.timezone || 'Africa/Lagos'}</span></div>{footer && <p className="sidebar-farm-summary">{footer}</p>}</div>
  </>;
  return <div className={cn('prototype-workspace app-workspace flex h-dvh overflow-hidden bg-background text-foreground',module.themeClass)}>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 z-[100] rounded-lg bg-card p-3 text-primary">Skip to content</a>
    <aside className="app-sidebar hidden lg:flex w-[244px] shrink-0 flex-col px-[19px]">{sidebar()}</aside>
    <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 lg:hidden" /><Dialog.Content aria-modal="true" aria-describedby={undefined} className="app-sidebar fixed left-0 top-0 bottom-0 z-50 w-[min(20rem,90vw)] flex flex-col px-[19px] outline-none lg:hidden"><Dialog.Title className="sr-only">Farm navigation</Dialog.Title>{sidebar(()=>setOpen(false))}</Dialog.Content></Dialog.Portal>
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
      <header className="workspace-topbar shrink-0 flex items-center gap-2 sm:gap-4 px-3 sm:px-6 xl:px-[38px] border-b bg-card">
        <Dialog.Trigger className="lg:hidden w-11 h-11 shrink-0 rounded-lg flex items-center justify-center hover:bg-muted" aria-label="Open navigation"><Menu className="h-5 w-5" /></Dialog.Trigger>
        <div aria-label="Current location" className="flex-1 min-w-0 flex gap-2 items-center text-xs"><Link to={module.openPath} className="text-muted-foreground hidden sm:inline">{module.shortLabel}</Link><ChevronRight className="h-3 w-3 text-muted-foreground hidden sm:block" /><span className="truncate font-medium">{label}</span></div>
        <WorkspaceSearch /><HeaderControls />
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto min-w-0 outline-none"><div className="workspace-content max-w-[1800px] mx-auto"><div className="workspace-status"><span><i />FARM OPERATIONS · {farmDateLabel(farmToday())}</span><button onClick={()=>setHelp(true)}>Page guide<ChevronRight className="w-3.5 h-3.5" /></button></div>{children}<footer className="workspace-footer"><span>© {new Date().getFullYear()} Tanner · Cultivating with clarity.</span><div className="flex items-center gap-3"><span className="hidden sm:inline">Africa/Lagos</span><PageHelp pageName={pageName} open={help} onOpenChange={setHelp} /></div></footer></div></main>
    </div></Dialog.Root>
  </div>;
}
