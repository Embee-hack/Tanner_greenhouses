import { useWorkspacePreferences } from '@/lib/workspacePreferences';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sprout, CalendarDays, ArrowUpRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { poultryClient, goatsClient } from '@/api/moduleClient';
import HeaderControls from '@/components/navigation/HeaderControls';
import ErrorBanner from '@/components/shared/ErrorBanner';
import { Button } from '@/components/ui/button';
import { moduleList, getStoredModuleKey, moduleRegistry } from '@/lib/modules';
import { farmDateLabel, farmToday } from '@/lib/farmDate';
export default function ModuleSelector() {
  const [data,setData]=useState({}),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const preferences=useWorkspacePreferences();
  const last=moduleRegistry[getStoredModuleKey() || preferences.defaultModule];
  const load=async()=>{
    setLoading(true);
    const results=await Promise.allSettled([base44.dashboard.greenhouse(),poultryClient.getDashboard(),goatsClient.getDashboard()]);
    setData(Object.fromEntries(['greenhouse','poultry','goats'].map((key,i)=>[key,results[i].status==='fulfilled'?results[i].value:null])));
    setError(results.some(r=>r.status==='rejected')?'Some farm summaries could not be loaded. You can still open a section.':'');setLoading(false);
  };
  useEffect(()=>{void load();},[]);
  const overview = key => key==='greenhouse' ? `${data.greenhouse?.greenhouses?.filter(g=>g.status==='active').length ?? '—'} active greenhouses` : key==='poultry' ? `${data.poultry?.summary?.active_flocks ?? '—'} active flocks` : `${data.goats?.summary?.total_goats ?? '—'} active goats`;
  return <div className="min-h-dvh bg-background"><header className="border-b bg-card px-4 sm:px-8 h-[76px] flex items-center justify-between gap-4"><Link to="/modules" className="flex items-center gap-2.5"><Sprout className="w-6 h-6 text-primary" /><span className="font-bold text-xl tracking-tight">Tanner<span className="text-primary">.</span></span></Link><HeaderControls /></header>
    <main className="max-w-7xl mx-auto px-4 py-8 md:px-8 md:py-12 space-y-8"><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-sm text-muted-foreground flex gap-2 items-center"><CalendarDays className="h-4 w-4" />{farmDateLabel(farmToday())} · Africa/Lagos</p><h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mt-3">Your farm, in focus.</h1><p className="text-muted-foreground mt-3 text-base">Choose a section to review your farm and record today’s work.</p></div>{last&&<Button asChild variant="outline"><Link to={last.openPath}>Continue in {last.shortLabel}<ArrowUpRight className="w-4 h-4" /></Link></Button>}</div>
      <ErrorBanner message={error} onRetry={load} />
      <section aria-label="Farm sections" className="grid md:grid-cols-3 gap-5">{moduleList.map((m,i)=><article key={m.key} className="farm-stat rounded-2xl border overflow-hidden"><div className="p-6"><div className="flex justify-between items-center"><span className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center"><m.icon className="w-6 h-6" style={{color:['#21663d','#a67523','#81563a'][i]}} /></span><span className="text-xs text-muted-foreground uppercase tracking-wider">Farm section</span></div><h2 className="text-xl font-semibold mt-6">{m.shortLabel}</h2><p className="text-sm text-muted-foreground mt-2 min-h-[63px] leading-relaxed">{m.description}</p><div className="py-5 mt-3 border-t"><p aria-busy={loading} className="text-lg font-semibold tabular-nums">{loading?'Loading summary…':data[m.key]?overview(m.key):'Summary unavailable'}</p><p className="text-sm text-muted-foreground mt-1">Current operations</p></div><Button asChild className="w-full justify-between"><Link to={m.openPath}>Open {m.shortLabel}<ArrowRight className="h-4 w-4" /></Link></Button></div></article>)}</section>
      <section className="rounded-xl border bg-card p-5 sm:p-6"><h2 className="font-semibold text-lg">Start your daily round</h2><p className="text-sm text-muted-foreground mt-1">Record care, production, or observations in the right farm section.</p><div className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/GreenhouseDailyLogs">Greenhouse care<ArrowUpRight /></Link></Button><Button asChild variant="outline"><Link to="/poultry/daily-logs">Poultry production<ArrowUpRight /></Link></Button><Button asChild variant="outline"><Link to="/goats/registry">Goat registry<ArrowUpRight /></Link></Button></div></section>
    </main></div>;
}
