import { livestockEnabled } from '@/lib/farmAvailability.js';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight } from 'lucide-react';
import Modal from '@/components/shared/Modal';
import { Input } from '@/components/ui/input';
import { poultryNavItems } from '@/modules/poultry/config';
import { goatNavItems } from '@/modules/goats/config';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';

const greenhousePages = [
  ['Dashboard','Overview'],['Greenhouses','Greenhouses'],['GreenhouseDailyLogs','Daily operations'],['CropCycles','Crop cycles'],['Harvests','Harvest & sales'],['Inventory','Inventory'],['NurseryBatches','Nursery batches'],['NurseryDailyLogs','Nursery daily logs'],['Incidents','Incident log'],['Treatments','Response log'],['Sales','Sales records'],['Expenses','Expenses'],['Workers','Team directory'],['WorkerAttendance','Attendance'],['WorkerGrievances','Worker issues'],['FarmCalendar','Farm calendar'],['Settings','Settings'],['Debts','Debts',true],['Compare','Compare houses',true],['UserManagement','Users & access',true],['ActivityLog','Activity log',true],
];
export default function WorkspaceSearch() {
  const { user } = useAuth();
  const [open,setOpen] = useState(false), [query,setQuery] = useState('');
  useEffect(()=>{
    const shortcut = event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen(value=>!value); } };
    window.addEventListener('keydown',shortcut); return ()=>window.removeEventListener('keydown',shortcut);
  },[]);
  const pages = useMemo(()=>[
    ...greenhousePages.map(([key,label,ownerOnly])=>({path:`/${key}`,label,ownerOnly,module:'Greenhouse'})),
    ...(livestockEnabled ? poultryNavItems : []).map(item=>({...item,module:'Poultry'})),
    ...(livestockEnabled ? goatNavItems : []).map(item=>({...item,module:'Goat Farm'})),
  ].filter(item=>!item.ownerOnly || isAdminUser(user)),[user]);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = pages.filter(item=>terms.every(term=>`${item.label} ${item.module}`.toLowerCase().includes(term)));
  return <>
    <button onClick={()=>{setQuery('');setOpen(true);}} aria-label="Search your farm" className="workspace-search"><Search className="w-4 h-4 shrink-0" /><span className="hidden xl:inline">Search your farm…</span><kbd className="hidden xl:inline ml-auto">⌘ K</kbd></button>
    <Modal open={open} onClose={()=>setOpen(false)} title="Search your farm">
      <Input aria-label="Search farm pages" placeholder="Try harvest, attendance, or inventory…" value={query} onChange={event=>setQuery(event.target.value)} />
      <p role="status" className="text-xs text-muted-foreground mt-3">{results.length} pages available to your account</p>
      <div className="mt-3 max-h-[50dvh] overflow-auto space-y-1">{results.map(item=><Link key={item.path} to={item.path} onClick={()=>setOpen(false)} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted focus-visible:bg-muted"><Search className="w-4 h-4 text-muted-foreground" /><span className="flex-1 text-sm font-medium">{item.label}<small className="block text-xs text-muted-foreground mt-1">{item.module}</small></span><ArrowUpRight className="w-4 h-4 text-muted-foreground" /></Link>)}{!results.length&&<p className="py-8 text-center text-muted-foreground">No pages match. Try a farm section or task name.</p>}</div>
    </Modal>
  </>;
}
