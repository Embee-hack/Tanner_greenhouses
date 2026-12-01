import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { ArrowRight, Sprout, AlertTriangle, CheckCircle2 } from 'lucide-react';
import FarmArt from '@/components/shared/FarmArt';
import StatusBadge from '@/components/shared/StatusBadge';
import { greenhouseIssueState } from '@/lib/greenhouseIssues';
import { cn } from '@/lib/utils';
import { farmDateLabel } from '@/lib/farmDate';

export default function GreenhouseExplorer({ greenhouses = [], cycles = [], incidents = [], metrics = {}, loading, unavailable }) {
  const [block,setBlock] = useState('all'), [selected,setSelected] = useState(null), [view,setView] = useState('health');
  const [blockRecords,setBlockRecords] = useState([]);
  useEffect(()=>{let live=true; base44.entities.Block.list().then(rows=>{if(live)setBlockRecords(rows);}).catch(()=>{}); return ()=>{live=false;};},[]);
  const groupName = house => house.block_name || house.block || blockRecords.find(item=>item.id===house.block_id)?.name || (house.block_id ? `Block ${house.block_id}` : 'Unassigned');
  const blocks = [...new Set(greenhouses.map(groupName))].sort();
  const visible = greenhouses.filter(house=>block === 'all' || groupName(house) === block);
  const house = visible.find(item=>item.id === selected) || visible.find(item=>item.status === 'active') || visible[0];
  const cycle = cycles.find(item=>item.greenhouse_id === house?.id && item.status === 'active');
  const current = metrics[house?.id];
  const issueState = item => greenhouseIssueState(item, incidents);
  const issueCount = item => issueState(item).count;
  const label = item => view === 'plants' ? `${metrics[item.id]?.active_plants?.toLocaleString() ?? '—'} plants` : view === 'yield' ? `${metrics[item.id]?.yield_per_plant?.toFixed(2) ?? '—'} kg/plant` : issueCount(item) ? `${issueCount(item)} open issue${issueCount(item) === 1 ? '' : 's'}` : 'No open issues';
  return <section aria-label="Explore your greenhouses" className="farm-explorer">
    <div className="rounded-2xl border bg-card min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5"><div><h2 className="font-bold text-base">Explore your greenhouses</h2><p className="text-xs text-muted-foreground mt-1.5">Select a house to see its story.</p></div><div className="explorer-segments" aria-label="Greenhouse metric">{[['health','Open issues'],['plants','Plants'],['yield','Yield']].map(([key,title])=><button key={key} aria-pressed={view===key} onClick={()=>setView(key)}>{title}</button>)}</div></div>
      <div className="px-5 pb-4 flex flex-wrap items-center gap-2">{['all',...blocks].map(key=><button key={key} onClick={()=>setBlock(key)} aria-pressed={block===key} className={cn('rounded-md px-3 py-2 text-xs font-medium',block===key?'bg-primary/10 text-primary':'text-muted-foreground hover:bg-muted')}>{key==='all'?'All blocks':key}</button>)}</div>
      <div className="atlas-legend" role="group" aria-label="Greenhouse color legend">
        <span data-tone="danger" className="status-badge"><AlertTriangle aria-hidden="true" />High / critical unresolved issue</span>
        <span data-tone="warning" className="status-badge"><AlertTriangle aria-hidden="true" />Other unresolved issue</span>
        <span data-tone="success" className="status-badge"><CheckCircle2 aria-hidden="true" />No recorded unresolved issues</span>
        <span className="atlas-selection-key">Selected marker: current greenhouse</span>
        <p>Colors show recorded unresolved issues in every view. Plants and Yield change the numbers only.</p>
      </div>
      <div className="farm-atlas border-t" aria-busy={loading || undefined}>
        {loading ? <div role="status" className="h-64 animate-pulse rounded-xl bg-muted m-4"><span className="sr-only">Loading greenhouses</span></div> : unavailable ? <p className="p-8 text-muted-foreground">Greenhouse records unavailable. Use Retry above.</p> : !visible.length ? <p className="p-8 text-muted-foreground">Add greenhouses to build your farm view.</p> : blocks.filter(key=>block==='all'||key===block).map(key=><div key={key} className="atlas-row"><div className="atlas-block"><span>{key==='Unassigned'?'—':key.replace(/^block\s*/i,'').slice(0,1)}</span><strong>{key}</strong><small>{visible.filter(item=>groupName(item)===key).length} houses</small></div><div className="atlas-tiles">{visible.filter(item=>groupName(item)===key).sort((a,b)=>String(a.code).localeCompare(String(b.code),undefined,{numeric:true})).map(item=>{const state=issueState(item),IssueIcon=state.tone==='success'?CheckCircle2:AlertTriangle;return <button key={item.id} data-tone={state.tone} title={`${item.code}: ${state.description}`} aria-label={`Select ${item.code}: ${label(item)}`} aria-pressed={house?.id===item.id} onClick={()=>setSelected(item.id)} className={cn('atlas-tile',house?.id===item.id&&'is-selected')}>{house?.id===item.id&&<span className="atlas-selected-marker">Selected</span>}<FarmArt className="w-full max-w-24 mx-auto" /><strong>{item.code}</strong><small>{label(item)}</small><span className="atlas-issue-indicator"><IssueIcon aria-hidden="true" />{state.tone==='danger'?'High / critical':state.tone==='warning'?'Needs review':'No open issues'}</span></button>;})}</div></div>)}
        <p className="flex flex-wrap gap-2 justify-between text-[max(0.625rem,var(--reading-font-min,0rem))] text-muted-foreground px-5 py-4"><span className="uppercase tracking-widest">Schematic block view</span><span>Record groupings · open issues do not establish crop health</span></p>
      </div>
    </div>
    {house && !loading && !unavailable && <aside aria-label="Selected greenhouse" className="house-inspector rounded-2xl border p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected greenhouse</p>
      <div className="house-inspector-heading"><div><h2 className="text-2xl font-bold">{house.code}</h2><p className="text-sm text-muted-foreground mt-1">{groupName(house)}</p><div className="mt-2"><StatusBadge status={house.status} /></div></div><FarmArt className="house-inspector-art text-primary" /></div>
      <div className="rounded-lg border bg-muted p-3"><p className="text-sm font-semibold flex items-start gap-2"><Sprout className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span>{cycle ? [cycle.crop_type,cycle.variety].filter(Boolean).join(' · ') || 'Active crop cycle' : 'No active crop cycle'}</span></p><p className="text-xs text-muted-foreground mt-2">{cycle?.planting_date ? `Planted ${farmDateLabel(cycle.planting_date)}` : 'Planting date not recorded'}</p>{!cycle&&<Link to="/CropCycles" className="inline-flex text-sm font-semibold text-primary mt-2 hover:underline">Start crop cycle<ArrowRight className="w-4 h-4 ml-1" /></Link>}</div>
      <dl className="grid grid-cols-2 gap-3 border-y py-3"><div><dt className="text-xs text-muted-foreground">Active plants</dt><dd className="text-2xl font-bold tabular-nums mt-1">{current?.active_plants?.toLocaleString() ?? '—'}</dd></div><div className="border-l pl-3"><dt className="text-xs text-muted-foreground">Active-cycle kg / plant</dt><dd className="text-2xl font-bold tabular-nums mt-1">{current?.yield_per_plant?.toFixed(2) ?? '—'}</dd></div></dl>
      <p className="text-xs text-muted-foreground">{current?.plant_source || 'No current plant count'}</p>
      <Link to={`/GreenhouseDetail?id=${encodeURIComponent(house.id)}`} className="flex justify-between items-center gap-2 bg-primary text-primary-foreground rounded-lg p-3 text-sm font-semibold">Explore {house.code}<ArrowRight className="w-4 h-4 shrink-0" /></Link>
    </aside>}
  </section>;
}
