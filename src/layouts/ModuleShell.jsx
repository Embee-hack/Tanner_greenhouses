import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import AppShell from '@/components/navigation/AppShell';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';
import { setStoredModuleKey } from '@/lib/modules';
export default function ModuleShell({ moduleKey, navItems, footerCopy }) {
  const { user } = useAuth();
  const location = useLocation();
  useEffect(()=>setStoredModuleKey(moduleKey),[moduleKey]);
  const visible = navItems.filter(item=>!item.ownerOnly || isAdminUser(user));
  const current = visible.find(item=>item.path === location.pathname);
  return <AppShell moduleKey={moduleKey} pageName={current?.label || 'Dashboard'} footer={footerCopy} navigation={close=>visible.map(item=><NavLink key={item.path} to={item.path} end={item.path === `/${moduleKey}`} onClick={close} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground/85 hover:bg-muted"><item.icon className="h-4 w-4 shrink-0" />{item.label}</NavLink>)}><Outlet /></AppShell>;
}
