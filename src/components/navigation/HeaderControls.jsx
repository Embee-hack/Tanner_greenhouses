import { livestockEnabled } from '@/lib/farmAvailability.js';
import { useWorkspacePreferences, previewWorkspaceTheme, saveWorkspaceTheme } from '@/lib/workspacePreferences';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, LayoutGrid, Moon, Sun, ChevronDown } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import CurrencySelector from './CurrencySelector';
import NotificationPanel from '@/components/shared/NotificationPanel';
import DebtReminderLink from '@/components/finance/DebtReminderLink';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';
export default function HeaderControls({ showNotifications = true }) {
  const { user, logout } = useAuth();
  const preferences=useWorkspacePreferences();
  const [dark,setDark] = useState(()=>document.documentElement.classList.contains('dark'));
  useEffect(()=>{const update=()=>setDark(document.documentElement.classList.contains('dark'));window.addEventListener('tanner:appearance-updated',update);return()=>window.removeEventListener('tanner:appearance-updated',update);},[]);
  useEffect(()=>{previewWorkspaceTheme(preferences.theme);},[preferences.theme]);
  const admin = isAdminUser(user), name = user?.full_name || user?.email || 'Account';
  const initials = name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  return <div className="flex items-center gap-1 sm:gap-2 shrink-0">
    <button aria-label={dark ? 'Use light appearance' : 'Use dark appearance'} title="Change appearance" onClick={()=>saveWorkspaceTheme(dark?'light':'dark')} className="w-11 h-11 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">{dark?<Sun className="w-5 h-5" />:<Moon className="w-5 h-5" />}</button>
    {admin && showNotifications && preferences.notificationsVisible && <NotificationPanel />}
    <DropdownMenu.Root><DropdownMenu.Trigger aria-label={`Account menu for ${name}`} className="flex items-center gap-2 h-11 px-1.5 sm:px-2 rounded-lg hover:bg-muted"><span className="rounded-full w-8 h-8 flex items-center justify-center bg-primary/10 text-primary text-xs font-semibold">{initials}</span><span className="hidden xl:block text-left ml-1 mr-2"><span className="block text-xs font-medium">{name}</span><span className="block text-[max(0.625rem,var(--reading-font-min,0rem))] text-muted-foreground mt-0.5">{admin?'Farm administrator':'Farm manager'}</span></span><ChevronDown className="w-3.5 h-3.5 text-muted-foreground hidden sm:block" /></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={8} className="z-[70] min-w-56 rounded-xl border bg-popover text-popover-foreground p-1.5 shadow-lg"><div className="px-3 py-3 border-b mb-1"><p className="font-semibold text-sm">{name}</p><p className="text-xs text-muted-foreground">{admin?'Administrator':'Farm manager'}</p></div>{livestockEnabled && <DropdownMenu.Item asChild><Link to="/modules" className="flex items-center gap-3 p-3 text-sm rounded-lg outline-none focus:bg-muted"><LayoutGrid className="h-4 w-4" />All farm sections</Link></DropdownMenu.Item>}<DropdownMenu.Separator className="h-px bg-border my-1" />{admin&&<div className="flex flex-wrap items-center gap-2 p-2"><CurrencySelector /><DebtReminderLink /></div>}<DropdownMenu.Item onSelect={()=>logout(false)} className="flex items-center gap-3 p-3 text-sm text-danger rounded-lg outline-none focus:bg-muted cursor-pointer"><LogOut className="h-4 w-4" />Sign out</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
  </div>;
}
