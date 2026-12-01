import AppShell from "@/components/navigation/AppShell.jsx";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  LayoutDashboard,
  Sprout,
  BarChart3,
  Activity,
  ShoppingCart,
  DollarSign,
  Bug,
  AlertTriangle,
  GitCompare,
  Leaf,
  FlaskConical,
  Package,
  CalendarDays,
  Users,
  HardHat,
  Settings,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { initNotificationStore } from "@/components/shared/NotificationStore.jsx";
import { useAuth } from "@/lib/AuthContext";
import { isAdminUser } from "@/lib/roles.js";
import { setStoredModuleKey } from "@/lib/modules";

const dashboardItem = { label: "Dashboard", icon: LayoutDashboard, page: "Dashboard" };
const settingsItem = { label: "Settings", icon: Settings, page: "Settings" };

const groupedNav = [
  {
    key: "operations",
    label: "Operations",
    icon: Sprout,
    defaultOpen: false,
    items: [
      { label: "Greenhouses", icon: Sprout, page: "Greenhouses" },
      { label: "Daily Logs", icon: CalendarDays, page: "GreenhouseDailyLogs" },
      { label: "Crop Cycles", icon: Leaf, page: "CropCycles" },
      { label: "Harvest & Sales", icon: BarChart3, page: "Harvests" },
      { label: "Inventory", icon: Package, page: "Inventory" },
    ],
  },
  {
    key: "nursery",
    label: "Nursery",
    icon: Leaf,
    defaultOpen: false,
    items: [
      { label: "Nursery Batches", icon: Sprout, page: "NurseryBatches" },
      { label: "Daily Nursery Logs", icon: Activity, page: "NurseryDailyLogs" },
    ],
  },
  {
    key: "plant_health",
    label: "Plant Health",
    icon: Bug,
    defaultOpen: false,
    items: [
      { label: "Incident Log", icon: AlertTriangle, page: "Incidents" },
      { label: "Response Log", icon: FlaskConical, page: "Treatments" },
    ],
  },
  {
    key: "finance",
    label: "Finance",
    icon: DollarSign,
    defaultOpen: false,
    items: [
      { label: "Sales Reports", icon: ShoppingCart, page: "Sales" },
      { label: "Expenses", icon: DollarSign, page: "Expenses" },
      { label: "Debts", icon: DollarSign, page: "Debts", ownerOnly: true },
    ],
  },
  {
    key: "team",
    label: "Team",
    icon: Users,
    defaultOpen: false,
    items: [
      { label: "Workers", icon: HardHat, page: "Workers" },
      { label: "Attendance Sheet", icon: CalendarDays, page: "WorkerAttendance" },
      { label: "Grievance Log", icon: AlertTriangle, page: "WorkerGrievances" },
    ],
  },
  {
    key: "planning",
    label: "Planning",
    icon: CalendarDays,
    defaultOpen: false,
    items: [
      { label: "Calendar", icon: CalendarDays, page: "FarmCalendar" },
      { label: "Compare", icon: GitCompare, page: "Compare", ownerOnly: true, hideUntilData: true },
    ],
  },
  {
    key: "admin",
    label: "Admin",
    icon: Activity,
    defaultOpen: false,
    items: [
      { label: "Users", icon: Users, page: "UserManagement", ownerOnly: true },
      { label: "Activity Log", icon: Activity, page: "ActivityLog", ownerOnly: true },
    ],
  },
];

const defaultFooterStats = {
  greenhouseCount: 0,
  cropSummary: "No crops",
};

const getCropSummary = (cycles) => {
  const cropTypes = [...new Set(
    (cycles || [])
      .map((cycle) => String(cycle?.crop_type || "").trim())
      .filter(Boolean)
  )];

  if (cropTypes.length === 0) return "No crops";
  if (cropTypes.length === 1) return cropTypes[0];
  if (cropTypes.length === 2) return `${cropTypes[0]} + ${cropTypes[1]}`;
  return `${cropTypes.length} crop types`;
};

function LayoutInner({ children, currentPageName }) {
  const { user } = useAuth();
  const [showCompare, setShowCompare] = useState(false);
  const [footerStats, setFooterStats] = useState(defaultFooterStats);
  const isOwner = isAdminUser(user);

  useEffect(() => {
    setStoredModuleKey("greenhouse");
  }, []);

  useEffect(() => {
    initNotificationStore();
  }, []);

  useEffect(() => {
    if (!isOwner) {
      setShowCompare(false);
      return;
    }

    let cancelled = false;
    Promise.all([base44.entities.Greenhouse.list("code", 3), base44.entities.HarvestRecord.list("-date", 1)])
      .then(([greenhouses, harvests]) => {
        if (!cancelled) {
          setShowCompare(greenhouses.length >= 2 && harvests.length > 0);
        }
      })
      .catch(() => {
        if (!cancelled) setShowCompare(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  useEffect(() => {
    let cancelled = false;

    const loadFooterStats = async () => {
      try {
        const [greenhouses, cycles] = await Promise.all([
          base44.entities.Greenhouse.list(),
          base44.entities.CropCycle.list(),
        ]);
        if (cancelled) return;
        setFooterStats({
          greenhouseCount: greenhouses.length,
          cropSummary: getCropSummary(cycles),
        });
      } catch {
        if (!cancelled) setFooterStats(defaultFooterStats);
      }
    };

    loadFooterStats();
    const unsubscribeGreenhouses = base44.entities.Greenhouse.subscribe(loadFooterStats);
    const unsubscribeCropCycles = base44.entities.CropCycle.subscribe(loadFooterStats);

    return () => {
      cancelled = true;
      unsubscribeGreenhouses();
      unsubscribeCropCycles();
    };
  }, []);

  const shouldShowItem = (item) => {
    if (item.ownerOnly && !isOwner) return false;
    if (item.hideUntilData && !showCompare) return false;
    return true;
  };

  const visibleGroups = groupedNav
    .map((section) => ({ ...section, items: section.items.filter(shouldShowItem) }))
    .filter((section) => section.items.length > 0);


  return <AppShell moduleKey="greenhouse" pageName={currentPageName} footer={`${footerStats.greenhouseCount} greenhouses · ${footerStats.cropSummary}`} navigation={close => <>
    <Link to={createPageUrl(dashboardItem.page)} onClick={close} aria-current={currentPageName === dashboardItem.page ? 'page' : undefined} className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-foreground/85 hover:bg-muted"><LayoutDashboard className="w-4 h-4" />Overview</Link>
    {visibleGroups.map(section => <div key={section.key} className={section.key==='admin'?'pt-4 mt-4 border-t border-white/10':'space-y-1'}>{section.key==='finance'&&<p className="nav-caption pt-6">Business & people</p>}<div className="space-y-1">{section.items.map(item => <Link key={item.page} to={createPageUrl(item.page)} onClick={close} aria-current={currentPageName === item.page ? 'page' : undefined} className="flex items-center gap-3 py-2.5 text-muted-foreground hover:bg-muted hover:text-foreground"><item.icon className="h-4 w-4 shrink-0" /><span>{{GreenhouseDailyLogs:'Daily operations',Treatments:'Response log',Sales:'Sales records',Workers:'Team directory',WorkerAttendance:'Attendance',WorkerGrievances:'Worker issues',FarmCalendar:'Farm calendar',Compare:'Compare houses',UserManagement:'Users & access'}[item.page]||item.label}</span></Link>)}</div></div>)}
    <Link to={createPageUrl(settingsItem.page)} onClick={close} aria-current={currentPageName === settingsItem.page ? 'page' : undefined} className="flex items-center gap-3 px-3 py-2.5 text-sm text-foreground/85 hover:bg-muted"><Settings className="w-4 h-4" />Settings</Link>
  </>}>{children}</AppShell>;

}

export default function Layout({ children, currentPageName }) {
  return <LayoutInner currentPageName={currentPageName}>{children}</LayoutInner>;
}
