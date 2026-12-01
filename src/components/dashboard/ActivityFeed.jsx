import { exportRecords } from '@/components/workspaces/RecordWorkspace';
import { Button } from '@/components/ui/button';
import { Download, Search, ArrowRight } from 'lucide-react';
import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart2,
  CalendarDays,
  DollarSign,
  FlaskConical,
  Leaf,
  Package,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Upload,
  User,
} from "lucide-react";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { createPageUrl } from "@/utils";

const ENTITY_CONFIG = {
  HarvestRecord: { icon: BarChart2, color: "bg-success/14 text-success", label: "Harvest" },
  Incident: { icon: AlertTriangle, color: "bg-danger/14 text-danger", label: "Incident" },
  ExpenseRecord: { icon: DollarSign, color: "bg-sky-400/14 text-sky-700 dark:text-sky-200", label: "Expense" },
  Treatment: { icon: FlaskConical, color: "bg-warning/14 text-warning", label: "Response" },
  NurseryBatch: { icon: Sprout, color: "bg-success/14 text-success", label: "Nursery Batch" },
  NurseryDailyLog: { icon: CalendarDays, color: "bg-teal-400/14 text-teal-700 dark:text-teal-200", label: "Nursery Log" },
  WorkerAttendance: { icon: CalendarDays, color: "bg-cyan-400/14 text-cyan-700 dark:text-cyan-200", label: "Attendance" },
  WorkerGrievance: { icon: AlertTriangle, color: "bg-orange-400/14 text-orange-700 dark:text-orange-200", label: "Grievance" },
  SalesRecord: { icon: ShoppingCart, color: "bg-success/14 text-success", label: "Sale" },
  CropCycle: { icon: Leaf, color: "bg-lime-400/14 text-lime-700 dark:text-lime-200", label: "Crop Cycle" },
  PlantPopulationLog: { icon: Sprout, color: "bg-teal-400/14 text-teal-700 dark:text-teal-200", label: "Population" },
  InventoryItem: { icon: Package, color: "bg-purple-400/14 text-purple-700 dark:text-purple-200", label: "Inventory" },
  CalendarEvent: { icon: CalendarDays, color: "bg-indigo-400/14 text-indigo-700 dark:text-indigo-200", label: "Calendar" },
  User: { icon: User, color: "bg-cyan-400/14 text-cyan-700 dark:text-cyan-200", label: "User" },
  Auth: { icon: ShieldCheck, color: "bg-muted/70 text-muted-foreground", label: "Auth" },
  File: { icon: Upload, color: "bg-warning/14 text-warning", label: "Upload" },
  EventReminder: { icon: Settings2, color: "bg-violet-400/14 text-violet-700 dark:text-violet-200", label: "Reminder" },
  UserProfile: { icon: User, color: "bg-cyan-400/14 text-cyan-700 dark:text-cyan-200", label: "Profile" },
};

const ACTION_BADGE = {
  create: "bg-success/14 text-success border-success/30",
  update: "bg-sky-400/14 text-sky-700 dark:text-sky-200 border-sky-300/30",
  delete: "bg-danger/14 text-danger border-danger/30",
  login: "bg-cyan-400/14 text-cyan-700 dark:text-cyan-200 border-cyan-300/30",
  logout: "bg-muted/70 text-muted-foreground border-border",
  invite: "bg-violet-400/14 text-violet-700 dark:text-violet-200 border-violet-300/30",
  setup: "bg-success/14 text-success border-success/30",
  upload: "bg-warning/14 text-warning border-warning/30",
  run: "bg-indigo-400/14 text-indigo-700 dark:text-indigo-200 border-indigo-300/30",
  dry_run: "bg-indigo-400/14 text-indigo-700 dark:text-indigo-200 border-indigo-300/30",
  test_email: "bg-pink-400/14 text-pink-200 border-pink-300/30",
};

const formatDayLabel = (isoDate) => {
  try {
    const parsed = parseISO(String(isoDate));
    if (isToday(parsed)) return "TODAY";
    if (isYesterday(parsed)) return "YESTERDAY";
    return format(parsed, "MMM d, yyyy").toUpperCase();
  } catch {
    return "UNKNOWN DATE";
  }
};

const formatTimeLabel = (isoDate) => {
  try {
    return format(parseISO(String(isoDate)), "hh:mm a");
  } catch {
    return String(isoDate || "");
  }
};

const normalizeAction = (action) =>
  String(action || "activity")
    .replace(/_/g, " ")
    .trim()
    .toUpperCase();

const sortByDateDesc = (rows) =>
  [...rows].sort((a, b) => String(b.created_date || "").localeCompare(String(a.created_date || "")));

const formatActivityCount = (count) => `${count} activit${count === 1 ? "y" : "ies"}`;

const getActivitySource = (log) => {
  const action = String(log?.action || "").trim().toLowerCase();
  const entity = String(log?.entity || "").trim();
  const entityId = String(log?.entity_id || "").trim();
  const isDeleteAction = action === "delete" || action === "bulk_delete";

  if (isDeleteAction || !entityId) {
    return null;
  }

  switch (entity) {
    case "Incident":
      return { href: createPageUrl(`Incidents?incident=${encodeURIComponent(entityId)}`) };
    case "Treatment":
      return { href: createPageUrl(`Treatments?response=${encodeURIComponent(entityId)}`) };
    case "NurseryBatch":
      return { href: createPageUrl(`NurseryBatches?batch=${encodeURIComponent(entityId)}`) };
    case "NurseryDailyLog":
      return { href: createPageUrl(`NurseryDailyLogs?log=${encodeURIComponent(entityId)}`) };
    case "SalesRecord":
      return { href: createPageUrl(`Sales?sale=${encodeURIComponent(entityId)}`) };
    case "ExpenseRecord":
      return { href: createPageUrl(`Expenses?expense=${encodeURIComponent(entityId)}`) };
    case "WorkerGrievance":
      return { href: createPageUrl(`WorkerGrievances?grievance=${encodeURIComponent(entityId)}`) };
    case "WorkerAttendance":
      return { href: createPageUrl(`WorkerAttendance?attendance=${encodeURIComponent(entityId)}`) };
    case "HarvestRecord":
      return { href: createPageUrl(`Harvests?harvest=${encodeURIComponent(entityId)}`) };
    case "InventoryItem":
      return { href: createPageUrl(`Inventory?item=${encodeURIComponent(entityId)}`) };
    case "CropCycle":
      return { href: createPageUrl(`CropCycles?cycle=${encodeURIComponent(entityId)}`) };
    case "CalendarEvent":
      return { href: createPageUrl(`FarmCalendar?event=${encodeURIComponent(entityId)}`) };
    case "User":
      return { href: createPageUrl(`UserManagement?user=${encodeURIComponent(entityId)}`) };
    case "Greenhouse":
      return { href: createPageUrl(`GreenhouseDetail?id=${encodeURIComponent(entityId)}`) };
    default:
      return null;
  }
};

export default function ActivityFeed() {
  const navigate = useNavigate();
  const [query,setQuery]=useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pulse, setPulse] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const data = await base44.entities.ActivityLog.list("-created_date", 200);
      setLogs(sortByDateDesc(data));
      setError("");
      setPulse(true);
      setTimeout(() => setPulse(false), 700);
    } catch (err) {
      setError(err?.message || "Failed to load activity feed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    const unsubscribe=base44.entities.ActivityLog.subscribe(event=>{
      if(event.type==='create' && event.data?.id){setLogs(previous=>previous.some(row=>row.id===event.data.id)?previous:sortByDateDesc([event.data,...previous]).slice(0,200));setPulse(true);setTimeout(()=>setPulse(false),700);}
      else void load();
    });
    return unsubscribe;
  },[]);
  const filtered=logs.filter(log=>JSON.stringify(log).toLowerCase().includes(query.toLowerCase()));
  return <div className="workflow-page activity-workspace"><div className="wf-toolbar"><label className="search-field"><Search className="icon" /><input aria-label="Search activity" placeholder="Find farm activity…" value={query} onChange={e=>setQuery(e.target.value)} /></label><span className="toolbar-spacer" /><Button variant="outline" size="sm" onClick={()=>exportRecords(filtered,[{key:'created_date',label:'Date'},{key:'summary',label:'Activity'},{key:'entity',label:'Record type'},{key:'action',label:'Action'},{key:'actor_name',label:'Actor'}],'Activity_history')}><Download className="w-4 h-4" />Export history</Button></div><section className="panel"><div className="activity-scope"><span>{pulse?'Refreshing…':'Recorded activity'}</span><small>Latest {logs.length} loaded events · source links open the existing record</small></div>{loading?<p role="status" className="p-6 text-muted-foreground">Loading activity…</p>:error?<p role="alert" className="p-6 text-danger">{error}</p>:filtered.length===0?<p className="p-8 text-muted-foreground">No matching activity recorded.</p>:<div className="activity-timeline">{filtered.map(log=>{const source=getActivitySource(log);return <article key={log.id} className="activity-timeline-item"><div className="page-eyebrow">{formatDayLabel(log.created_date)} · {formatTimeLabel(log.created_date)}</div><h3>{log.summary||'Activity recorded'}</h3><p>{ENTITY_CONFIG[log.entity]?.label||log.entity} · {normalizeAction(log.action)} · By {log.actor_name||log.actor_email||'System'}</p>{log.details&&<p>{log.details}</p>}{source&&<button className="text-button mt-3" onClick={()=>navigate(source.href)}>Open record<ArrowRight className="icon" /></button>}</article>;})}</div>}</section></div>;
}
