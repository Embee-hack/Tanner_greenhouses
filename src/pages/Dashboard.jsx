import GreenhouseExplorer from '@/components/dashboard/GreenhouseExplorer';
import WorkspacePills from '@/components/dashboard/WorkspacePills';
import { ChartData } from "@/components/shared/ChartPanel.jsx";
import PageHeader from "@/components/shared/PageHeader.jsx";
import FinancialScope from "@/components/shared/FinancialScope.jsx";
import { farmToday, farmDateLabel, addFarmDays } from "@/lib/farmDate.js";
import { activePlantCount, greenhouseProduction, saleValue } from "@/lib/greenhouseMetrics.js";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/dashboard/StatCard";
import AlertsBanner from "@/components/dashboard/AlertsBanner";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LaunchChecklist from "@/components/shared/LaunchChecklist.jsx";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { isAdminUser } from "@/lib/roles.js";
import { useCurrency } from "@/components/shared/CurrencyProvider.jsx";
import { getErrorMessage } from "@/lib/errors.js";
import { isIncidentActive } from "@/lib/incidents.js";
import { buildLaunchChecklistItems } from "@/lib/launchChecklist.js";
import { getDashboardCacheKey, normalizeDashboardData, readDashboardCache, writeDashboardCache } from "@/lib/dashboardSnapshot.js";
import {
  CalendarDays, DollarSign, TrendingUp, Package, Sprout, BarChart2, ShoppingCart, AlertTriangle, Warehouse
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend
} from "recharts";
import { Link } from "react-router-dom";

const getLast12MonthKeys = () => {
  const keys = [];
  const anchor = new Date(`${farmToday()}T12:00:00`);
  for (let i = 11; i >= 0; i -= 1) {
    const monthDate = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
    const year = monthDate.getFullYear();
    const month = String(monthDate.getMonth() + 1).padStart(2, "0");
    keys.push(`${year}-${month}`);
  }
  return keys;
};

const formatMonthTick = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || "";
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(date);
};

const formatMonthLabel = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || "";
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(date);
};

const parseCalendarDate = (value) => {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const getCalendarRange = (event) => {
  const start = parseCalendarDate(event?.date);
  const end = parseCalendarDate(event?.end_date || event?.date);
  if (!start || !end) return null;
  return start.getTime() <= end.getTime() ? { start, end } : { start: end, end: start };
};

const formatCalendarRange = (event) => {
  const range = getCalendarRange(event);
  if (!range) return "Date not set";

  const sameDay = range.start.toDateString() === range.end.toDateString();
  if (sameDay) {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(range.start);
  }

  const sameYear = range.start.getFullYear() === range.end.getFullYear();
  const startLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(range.start);
  const endLabel = new Intl.DateTimeFormat("en-US", sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" }).format(range.end);
  return `${startLabel} - ${endLabel}`;
};

export default function Dashboard() {
  const { fmt, currencyCode } = useCurrency();
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  const cacheKey = getDashboardCacheKey(isAdmin);
  const cachedDashboard = readDashboardCache(cacheKey);
  const [greenhouses, setGreenhouses] = useState(() => cachedDashboard?.greenhouses || []);
  const [cycles, setCycles] = useState(() => cachedDashboard?.cycles || []);
  const [harvests, setHarvests] = useState(() => cachedDashboard?.harvests || []);
  const [sales, setSales] = useState(() => cachedDashboard?.sales || []);
  const [expenses, setExpenses] = useState(() => cachedDashboard?.expenses || []);
  const [popLogs, setPopLogs] = useState(() => cachedDashboard?.popLogs || []);
  const [incidents, setIncidents] = useState(() => cachedDashboard?.incidents || []);
  const [inventoryItems, setInventoryItems] = useState(() => cachedDashboard?.inventoryItems || []);
  const [workerCount, setWorkerCount] = useState(() => cachedDashboard?.workerCount ?? cachedDashboard?.workers?.length ?? 0);
  const [calendarEvents, setCalendarEvents] = useState(() => cachedDashboard?.calendarEvents || []);
  const [loading, setLoading] = useState(() => !cachedDashboard);
  const [reportPeriod, setReportPeriod] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const applyDashboardData = (data) => {
    const next = normalizeDashboardData(data);
    setGreenhouses(next.greenhouses);
    setCycles(next.cycles);
    setHarvests(next.harvests);
    setSales(next.sales);
    setExpenses(next.expenses);
    setPopLogs(next.popLogs);
    setIncidents(next.incidents);
    setInventoryItems(next.inventoryItems);
    setWorkerCount(next.workerCount ?? next.workers.length);
    setCalendarEvents(next.calendarEvents);
  };

  const loadDashboardDataFallback = async () => {
    const [gh, cy, ha, sa, ex, po, inc, inv, workerRows, eventRows] = await Promise.all([
      base44.entities.Greenhouse.list("code"),
      base44.entities.CropCycle.list(),
      base44.entities.HarvestRecord.list("-date"),
      isAdmin ? base44.entities.SalesRecord.list("-date") : Promise.resolve([]),
      isAdmin ? base44.entities.ExpenseRecord.list("-date") : Promise.resolve([]),
      base44.entities.PlantPopulationLog.list("-date"),
      base44.entities.Incident.list("-date", 100),
      base44.entities.InventoryItem.list("-updated_date", 200),
      base44.entities.Worker.list(),
      base44.entities.CalendarEvent.list("date", 120),
    ]);

    return {
      greenhouses: gh,
      cycles: cy,
      harvests: ha,
      sales: sa,
      expenses: ex,
      popLogs: po,
      incidents: inc,
      inventoryItems: inv,
      workers: workerRows,
      workerCount: workerRows.length,
      calendarEvents: eventRows,
    };
  };

  const load = async () => {
    const cached = readDashboardCache(cacheKey);
    try {
      if (cached) {
        applyDashboardData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setRefreshing(true);
      let data;
      try {
        data = await base44.dashboard.greenhouse();
      } catch (err) {
        if (err?.status !== 404) throw err;
        data = await loadDashboardDataFallback();
      }
      applyDashboardData(data);
      writeDashboardCache(cacheKey, data);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, [cacheKey]);

  const financialFrom = reportPeriod === 'month' ? `${farmToday().slice(0,7)}-01` : reportPeriod === '90days' ? addFarmDays(farmToday(),-89) : '';
  const financialSales = sales.filter(row=>!financialFrom || row.date >= financialFrom);
  const financialExpenses = expenses.filter(row=>!financialFrom || row.date >= financialFrom);
  const totalRevenue = financialSales.reduce((sum,row)=>sum+saleValue(row),0);
  const totalExpenses = financialExpenses.reduce((sum,row)=>sum+Number(row.amount||0),0);
  const totalProfit = totalRevenue - totalExpenses;
  const totalKg = harvests.reduce((s, h) => s + (h.kg_harvested || 0), 0);
  const activeGreenhouses = greenhouses.filter((g) => g.status === "active").length;
  const activeIncidents = incidents.filter((incident) => isIncidentActive(incident.status)).length;
  const activeCycles = cycles.filter((cycle) => cycle.status === "active").length;

  const plantCounts = greenhouses.filter(g => g.status === 'active').map(g => activePlantCount(g.id,cycles,popLogs));
  const knownPlants = plantCounts.filter(p=>p.value != null);
  const missingPlants = plantCounts.length - knownPlants.length;
  const totalActivePlants = knownPlants.length ? knownPlants.reduce((sum,p)=>sum+p.value,0) : null;
  const plantLabel = totalActivePlants == null ? 'Unavailable' : `${totalActivePlants.toLocaleString()}${missingPlants ? '+' : ''}`;

  const monthlyRevMap = {};
  const monthlyExpMap = {};
  const monthlyHarvestMap = {};
  sales.forEach(s => {
    const key = s.date ? s.date.slice(0, 7) : null;
    if (!key) return;
    monthlyRevMap[key] = (monthlyRevMap[key] || 0) + (saleValue(s));
  });
  expenses.forEach(e => {
    const key = e.date ? e.date.slice(0, 7) : null;
    if (!key) return;
    monthlyExpMap[key] = (monthlyExpMap[key] || 0) + (e.amount || 0);
  });
  harvests.forEach((harvest) => {
    const key = harvest.date ? harvest.date.slice(0, 7) : null;
    if (!key) return;
    monthlyHarvestMap[key] = (monthlyHarvestMap[key] || 0) + (harvest.kg_harvested || 0);
  });
  const last12Months = getLast12MonthKeys();
  const revenueChart = last12Months.map(month => ({
    month,
    monthLabel: formatMonthLabel(month),
    revenue: monthlyRevMap[month] == null ? null : Number(monthlyRevMap[month].toFixed(2)),
    profit: monthlyRevMap[month] == null && monthlyExpMap[month] == null ? null : Number(((monthlyRevMap[month] || 0) - (monthlyExpMap[month] || 0)).toFixed(2)),
  }));
  const harvestChart = last12Months.map((month) => ({
    month,
    monthLabel: formatMonthLabel(month),
    harvest: monthlyHarvestMap[month] == null ? null : Number(monthlyHarvestMap[month].toFixed(2)),
  }));

  const ghMetrics = greenhouses.map(gh => {
    const production = greenhouseProduction(gh.id, cycles, popLogs, harvests);
    const activePlants = production.plants.value;
    const yield_per_plant = production.yield_per_plant;
    return {
      greenhouse_id: gh.id,
      active_plants: activePlants,
      plant_source: production.plants.source,
      harvest_kg: production.kg,
      yield_per_plant,
    };
  });

  const metricsMap = Object.fromEntries(ghMetrics.map(m => [m.greenhouse_id, m]));

  const topYield = [...ghMetrics]
    .filter(m => m.yield_per_plant != null)
    .sort((a, b) => b.yield_per_plant - a.yield_per_plant)
    .slice(0, 5)
    .map(m => ({
      name: greenhouses.find(g => g.id === m.greenhouse_id)?.code || m.greenhouse_id,
      yield: parseFloat(m.yield_per_plant.toFixed(2)),
    }));

  const today = new Date(`${farmToday()}T12:00:00`);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const weekEnd = new Date(todayStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const checklistItems = buildLaunchChecklistItems({
    greenhouses,
    cycles,
    harvests,
    sales,
    expenses,
    inventoryItems,
    workerCount,
    calendarEvents,
  }, isAdmin);
  const pendingChecklistItems = checklistItems.filter((item) => !item.done);
  const upcomingEvents = calendarEvents
    .filter((event) => {
      const range = getCalendarRange(event);
      if (!range) return false;
      return range.end >= todayStart && range.start <= weekEnd;
    })
    .sort((a, b) => {
      const aStart = getCalendarRange(a)?.start?.getTime() || 0;
      const bStart = getCalendarRange(b)?.start?.getTime() || 0;
      return aStart - bStart;
    });


  return (
    <div className="p-3 sm:p-4 md:p-6 space-y-5">
      <PageHeader title="Your farm. In full view." subtitle={`${farmDateLabel(farmToday())} · Greenhouse operations`} actions={<div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/Harvests">Log harvest & sale</Link></Button><Button asChild><Link to="/GreenhouseDailyLogs">Record daily care</Link></Button></div>} />
      <WorkspacePills active="greenhouse" />
      <div className="flex flex-wrap gap-3 items-end justify-between"><p className="text-sm text-muted-foreground max-w-2xl">Plant counts and productivity: current active cycles. Charts: the last 12 months. Financial cards use the selected period.</p>{isAdmin&&<label className="text-sm font-medium space-y-1 block">Financial period<select aria-label="Financial period" className="block h-11 border border-input rounded-lg bg-card px-3 text-sm" value={reportPeriod} onChange={e=>setReportPeriod(e.target.value)}><option value="all">All recorded history</option><option value="month">This month</option><option value="90days">Last 90 days</option></select></label>}</div>
      <ErrorBanner message={loadError} onRetry={load} />
      {refreshing && !loading ? (
        <div className="flex justify-end">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            Syncing dashboard...
          </span>
        </div>
      ) : null}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {isAdmin ? (
          <>
            <StatCard title="Recorded sale value" value={fmt(totalRevenue)} icon={DollarSign} color="success" loading={loading} unavailable={Boolean(loadError)} subtitle={`${reportPeriod === "all" ? "All history" : reportPeriod === "month" ? "This month" : "Last 90 days"} · includes credit sales`} />
            <StatCard title="Sales less expenses" value={fmt(totalProfit)} icon={TrendingUp} color={totalProfit >= 0 ? "primary" : "danger"} loading={loading} unavailable={Boolean(loadError)} subtitle="Recorded values · before unrecorded costs" />
            <StatCard title="Total Expenses" value={fmt(totalExpenses)} icon={Package} color="warning" loading={loading} unavailable={Boolean(loadError)} subtitle="Selected period · all house allocations" />
            <StatCard title="Active Plants" value={plantLabel} icon={Sprout} color="accent" loading={loading} unavailable={Boolean(loadError)} subtitle={`${knownPlants.length}/${plantCounts.length} active houses · counts or planting estimates`} />
          </>
        ) : (
          <>
            <StatCard title="Active Greenhouses" value={activeGreenhouses} icon={Warehouse} color="primary" loading={loading} unavailable={Boolean(loadError)} subtitle={`${activeCycles} crop cycle${activeCycles === 1 ? "" : "s"} running`} />
            <StatCard title="Active Plants" value={plantLabel} icon={Sprout} color="accent" loading={loading} unavailable={Boolean(loadError)} subtitle={`${knownPlants.length}/${plantCounts.length} houses have counts or estimates`} />
            <StatCard title="Harvest Volume" value={`${totalKg.toLocaleString()} kg`} icon={BarChart2} color="success" loading={loading} unavailable={Boolean(loadError)} subtitle="Recorded harvest output" />
            <StatCard title="Active Incidents" value={activeIncidents} icon={AlertTriangle} color={activeIncidents > 0 ? "warning" : "primary"} loading={loading} unavailable={Boolean(loadError)} subtitle="Issues needing follow-up" />
          </>
        )}
      </div>

      <GreenhouseExplorer greenhouses={greenhouses} cycles={cycles} incidents={incidents} metrics={metricsMap} loading={loading} unavailable={Boolean(loadError)} />

      {/* Alerts Banner */}
      {!loading && (
        <AlertsBanner
          harvests={harvests}
          incidents={incidents}
          expenses={expenses}
          inventoryItems={inventoryItems}
          greenhouses={greenhouses}
          cycles={cycles}
          includeFinanceAlerts={isAdmin}
        >
          <div className="border-t border-border p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary" />Scheduled work · next 7 days ({upcomingEvents.length})</h3>
              <Button asChild size="sm" variant="outline"><Link to="/FarmCalendar">Open Calendar</Link></Button>
            </div>
              <div>
                <div className="space-y-2">
                  {upcomingEvents.length === 0 ? (
                    <div className="rounded-xl border border-border px-3 py-3 text-xs text-muted-foreground">No calendar events in the next 7 days.</div>
                  ) : (
                    upcomingEvents.map((event) => (
                      <Link to="/FarmCalendar" key={event.id} className="block rounded-xl border border-border px-3 py-3 hover:border-primary">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">{event.title}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatCalendarRange(event)}
                              {event.greenhouse_id ? ` · ${greenhouses.find((gh) => gh.id === event.greenhouse_id)?.code || "General"}` : " · General"}
                            </p>
                          </div>
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[max(0.6875rem,var(--reading-font-min,0rem))] font-semibold capitalize text-primary">
                            {String(event.event_type || "other").replace(/_/g, " ")}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
          </div>
        </AlertsBanner>
      )}

      {pendingChecklistItems.length > 0 && <LaunchChecklist items={pendingChecklistItems} title="Launch Checklist" mode="pending" />}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm text-foreground">
              {isAdmin ? "Monthly Revenue & Profit" : "Monthly Harvest Output"}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            {isAdmin ? `Amount (${currencyCode}) · last 12 months` : "Kg harvested · last 12 months"}
          </p>
          <ChartData loading={loading} title="Dashboard"><ResponsiveContainer width="100%" height={200}>
            <LineChart data={isAdmin ? revenueChart : harvestChart} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatMonthTick}
              />
              <YAxis
                tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }}
                width={80}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) => (isAdmin ? fmt(value, 0) : `${value} kg`)}
              />
              <Tooltip
                formatter={(value, name) => [isAdmin ? fmt(value) : `${value} kg`, name]}
                labelFormatter={(_, payload) => payload?.[0]?.payload?.monthLabel || ""}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} />
              {isAdmin ? (
                <>
                  <Line type="linear" dataKey="revenue" name="Revenue" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  <Line type="linear" dataKey="profit" name="Profit" stroke="hsl(var(--chart-2))" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                </>
              ) : (
                <Line type="linear" dataKey="harvest" name="Harvest" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              )}
            </LineChart>
          </ResponsiveContainer></ChartData>
        </div>

        <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-sm text-foreground">Top 5 — Yield/Plant</h3>
          </div>
          {topYield.length > 0 ? (
            <ChartData loading={loading} title="Dashboard"><ResponsiveContainer width="100%" height={180}>
              <BarChart data={topYield} barCategoryGap="35%">
                <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} label={{ value: "kg / plant", angle: -90, position: "insideLeft", offset: 10, style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" } }} />
                <Tooltip formatter={(v) => [`${v} kg`, "Yield/Plant"]} />
                <Bar dataKey="yield" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer></ChartData>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-muted-foreground text-sm">No harvest data yet</div>
          )}
        </div>
      </div>

      {isAdmin && !loading && <FinancialScope sales={financialSales} harvests={harvests} />}

    </div>
  );
}
