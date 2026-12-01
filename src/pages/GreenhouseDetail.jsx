import { Button } from '@/components/ui/button';
import { chartTick, compactNumber, monthTick } from '@/lib/chartFormatting';
import { farmDateLabel } from '@/lib/farmDate';
import FarmArt from '@/components/shared/FarmArt';
import { saleValue } from "@/lib/greenhouseMetrics.js";
import { ChartData } from "@/components/shared/ChartPanel.jsx";
import { greenhouseProduction } from "@/lib/greenhouseMetrics.js";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useCurrency } from "@/components/shared/CurrencyProvider.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import StatusBadge from "@/components/shared/StatusBadge.jsx";
import { useAuth } from "@/lib/AuthContext";
import { getErrorMessage } from "@/lib/errors.js";
import { formatIncidentAffectedPlants, getIncidentTitle, getIncidentTypeLabel, isIncidentActive } from "@/lib/incidents.js";
import { isAdminUser } from "@/lib/roles.js";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  ArrowLeft, Sprout, TrendingUp, DollarSign, Package,
  Leaf, BarChart2, AlertTriangle, FlaskConical, CalendarDays
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line } from "recharts";
import { cn } from "@/lib/utils";

const severityConfig = {
  low: { bg: "bg-sky-400/14", text: "text-sky-700 dark:text-sky-200", border: "border-sky-300/30" },
  medium: { bg: "bg-warning/14", text: "text-warning", border: "border-warning/30" },
  high: { bg: "bg-orange-400/14", text: "text-orange-700 dark:text-orange-200", border: "border-orange-300/30" },
  critical: { bg: "bg-danger/14", text: "text-danger", border: "border-danger/30" },
};

const statusDot = {
  open: "bg-red-500",
  treated: "bg-amber-500",
  in_progress: "bg-amber-500",
  monitoring: "bg-blue-500",
  resolved: "bg-emerald-500",
};

const truncateText = (value, maxLength = 110) => {
  const text = String(value || "").trim();
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
};

const getNurseryApplicationsSummary = (log) => {
  const items = [
    log?.pesticide_applied ? `Pesticide: ${log.pesticide_applied}` : "",
    log?.fungicide_applied ? `Fungicide: ${log.fungicide_applied}` : "",
    log?.nutrients_applied ? `Nutrients: ${log.nutrients_applied}` : "",
  ].filter(Boolean);

  return items.length > 0 ? truncateText(items.join(" · ")) : "No products logged";
};

const getNurseryWateringSummary = (log) => {
  const parts = [];
  if (Number(log?.fertigation_intervals || 0) > 0) {
    parts.push(`Fertigation ${log.fertigation_intervals} x ${log.fertigation_minutes_per_interval || 0} min`);
  }
  if (Number(log?.irrigation_intervals || 0) > 0) {
    parts.push(`Irrigation ${log.irrigation_intervals} x ${log.irrigation_minutes_per_interval || 0} min`);
  }
  return parts.length > 0 ? parts.join(" · ") : "No watering intervals logged";
};

function StatBox({ label, value, icon: Icon, color }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center gap-2 mb-1">
        {Icon && <Icon className={cn("w-4 h-4", color || "text-muted-foreground")} />}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="text-xl font-bold text-foreground">{value ?? "—"}</div>
    </div>
  );
}

export default function GreenhouseDetail() {
  const { fmt, currencyCode, rate } = useCurrency();
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const [gh, setGh] = useState(null);
  const [cycles, setCycles] = useState([]);
  const [harvests, setHarvests] = useState([]);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [popLogs, setPopLogs] = useState([]);
  const [nurseryBatches, setNurseryBatches] = useState([]);
  const [nurseryLogs, setNurseryLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [ghRes, cy, ha, sa, ex, inc, tr, po, nb, nl] = await Promise.all([
        base44.entities.Greenhouse.filter({ id }),
        base44.entities.CropCycle.filter({ greenhouse_id: id }),
        base44.entities.HarvestRecord.filter({ greenhouse_id: id }),
        isAdmin ? base44.entities.SalesRecord.filter({ greenhouse_id: id }) : Promise.resolve([]),
        isAdmin ? base44.entities.ExpenseRecord.filter({ greenhouse_id: id }) : Promise.resolve([]),
        base44.entities.Incident.filter({ greenhouse_id: id }),
        base44.entities.Treatment.filter({ greenhouse_id: id }),
        base44.entities.PlantPopulationLog.filter({ greenhouse_id: id }),
        base44.entities.NurseryBatch.filter({ greenhouse_id: id }),
        base44.entities.NurseryDailyLog.filter({ greenhouse_id: id }),
      ]);
      setGh(ghRes[0]);
      setCycles(cy);
      setHarvests(ha);
      setSales(sa);
      setExpenses(ex);
      setIncidents(inc);
      setTreatments(tr);
      setPopLogs(po);
      setNurseryBatches(nb);
      setNurseryLogs(nl);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load greenhouse details."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, isAdmin]);

  if (loading) return (
    <div className="p-6 space-y-4">
      {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)}
    </div>
  );

  if (!gh) return (
    <div className="p-6 space-y-4">
      <ErrorBanner message={loadError} onRetry={load} />
      <div className="text-center text-muted-foreground">Greenhouse not found.</div>
    </div>
  );

  const greenhouseName = gh.name || gh.code || "Unnamed Greenhouse";

  const totalRevenue = sales.reduce((s, r) => s + (saleValue(r)), 0);
  const totalExpense = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalProfit = totalRevenue - totalExpense;
  const totalKg = harvests.reduce((s, h) => s + (h.kg_harvested || 0), 0);
  const production = greenhouseProduction(id, cycles, popLogs, harvests);
  const activePlants = production.plants.value;
  const yieldPerPlant = production.yield_per_plant?.toFixed(2) ?? null;
  const openIncidents = incidents.filter(i => isIncidentActive(i.status));
  const activeNurseryBatches = nurseryBatches.filter((batch) => String(batch.status || "active") === "active");
  const latestNurseryLog = nurseryLogs
    .slice()
    .sort((a, b) => String(b.log_date || "").localeCompare(String(a.log_date || "")))[0];
  const populationChart = popLogs
    .slice()
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
    .slice(-8)
    .map((log) => ({
      date: log.date,
      active_plants: log.active_plants || 0,
    }));

  // Monthly harvest chart
  const harvestByMonth = {};
  harvests.forEach(h => {
    const key = h.date?.slice(0, 7);
    if (key) harvestByMonth[key] = (harvestByMonth[key] || 0) + (h.kg_harvested || 0);
  });
  const harvestChart = Object.entries(harvestByMonth).sort().slice(-8).map(([m, kg]) => ({ month: m, kg: parseFloat(kg.toFixed(1)) }));

  // Monthly revenue chart
  const revByMonth = {};
  sales.forEach(s => {
    const key = s.date?.slice(0, 7);
    if (key) revByMonth[key] = (revByMonth[key] || 0) + (saleValue(s));
  });
  const revenueChart = Object.entries(revByMonth).sort().slice(-8).map(([m, v]) => ({ month: m, revenue: parseFloat(v.toFixed(0)) }));

  const statusConfig = {
    active: { label: "Active", cls: "bg-success/14 text-success border-success/35" },
    inactive: { label: "Inactive", cls: "bg-muted/70 text-muted-foreground border-border" },
    maintenance: { label: "Maintenance", cls: "bg-warning/14 text-warning border-warning/35" },
  };
  const sc = statusConfig[gh.status] || statusConfig.active;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <ErrorBanner message={loadError} onRetry={load} />

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to={createPageUrl("Greenhouses")} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-foreground">{greenhouseName}</h1>
            <span className="text-sm text-muted-foreground font-mono">{gh.code}</span>
            <span className={cn("px-2.5 py-0.5 rounded-full text-xs font-semibold border", sc.cls)}>{sc.label}</span>
          </div>
          {gh.notes && <p className="text-sm text-muted-foreground mt-0.5">{gh.notes}</p>}
        </div>
        <Button asChild variant="outline"><Link to={`/Greenhouses?edit=${encodeURIComponent(id)}`}>Edit greenhouse</Link></Button>
      </div>

      <div className="workflow-page"><div className="record-profile profile-house"><div className="record-profile-art"><FarmArt className="w-full text-primary/70" /></div><div className="record-profile-story"><span className="eyebrow">GREENHOUSE PASSPORT</span><h2>{gh.code} · {greenhouseName}</h2><p>{gh.area?`${gh.area.toLocaleString()} m²`:'Area not recorded'} · {gh.capacity_plants?`${gh.capacity_plants.toLocaleString()} plant spaces`:'Capacity not recorded'}</p><StatusBadge status={gh.status} /></div></div></div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {isAdmin ? (
          <>
            <StatBox label="Total Revenue" value={fmt(totalRevenue)} icon={DollarSign} color="text-emerald-600" />
            <StatBox label="Total Expenses" value={fmt(totalExpense)} icon={TrendingUp} color="text-amber-600" />
            <StatBox label="Net Profit" value={fmt(totalProfit)} icon={TrendingUp} color={totalProfit >= 0 ? "text-emerald-600" : "text-red-600"} />
            <StatBox label="Total Harvest" value={`${totalKg.toLocaleString()} kg`} icon={Package} color="text-primary" />
            <StatBox label="Active Plants" value={activePlants?.toLocaleString() ?? "Unavailable"} icon={Sprout} color="text-green-600" />
            <StatBox label="Yield/Plant" value={yieldPerPlant ? `${yieldPerPlant} kg` : "—"} icon={BarChart2} color="text-blue-600" />
          </>
        ) : (
          <>
            <StatBox label="Total Harvest" value={`${totalKg.toLocaleString()} kg`} icon={Package} color="text-primary" />
            <StatBox label="Active Plants" value={activePlants?.toLocaleString() ?? "Unavailable"} icon={Sprout} color="text-green-600" />
            <StatBox label="Yield/Plant" value={yieldPerPlant ? `${yieldPerPlant} kg` : "—"} icon={BarChart2} color="text-blue-600" />
            <StatBox label="Crop Cycles" value={cycles.length} icon={Leaf} color="text-primary" />
            <StatBox label="Active Incidents" value={openIncidents.length} icon={AlertTriangle} color={openIncidents.length > 0 ? "text-amber-600" : "text-emerald-600"} />
            <StatBox label="Responses" value={treatments.length} icon={FlaskConical} color="text-violet-600" />
          </>
        )}
      </div>

      {/* Active incidents alert */}
      {openIncidents.length > 0 && (
        <div className="bg-warning/10 border border-warning/30 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" />
          <div>
            <div className="text-sm font-semibold text-warning">{openIncidents.length} active incident{openIncidents.length > 1 ? "s" : ""}</div>
            <div className="text-xs text-warning/85 mt-0.5">{openIncidents.map(i => getIncidentTitle(i)).join(" · ")}</div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-card rounded-xl border border-border p-4 sm:p-5 min-w-0">
          <h3 className="font-semibold text-base mb-1">Monthly Harvest (kg)</h3>
          <p className="text-xs text-muted-foreground mb-4">Recorded harvest by month · kg</p>
          {harvestChart.length > 0 ? (
            <ChartData loading={loading} title="Monthly harvest" subtitle="Kilograms"><ResponsiveContainer width="100%" height={240}>
              <BarChart data={harvestChart} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={chartTick} tickFormatter={monthTick} minTickGap={32} interval="preserveStartEnd" padding={{ left: 8, right: 24 }} tickMargin={10} axisLine={false} tickLine={false} height={40} />
                <YAxis tick={chartTick} tickFormatter={compactNumber} width={66} tickMargin={8} axisLine={false} tickLine={false} />
                <Tooltip labelFormatter={monthTick} formatter={v => [`${v} kg`, "Harvest"]} />
                <Bar dataKey="kg" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer></ChartData>
          ) : <div className="h-[180px] flex items-center justify-center text-muted-foreground text-sm">No harvest data</div>}
        </div>

        <div className="bg-card rounded-xl border border-border p-4 sm:p-5 min-w-0">
          <h3 className="font-semibold text-base mb-1">{isAdmin ? "Monthly Revenue" : "Active Plant Trend"}</h3>
          <p className="text-xs text-muted-foreground mb-4">{isAdmin ? `Recorded sale value · ${currencyCode}` : "Recorded active plants by observation date"}</p>
          {(isAdmin ? revenueChart.length > 0 : populationChart.length > 0) ? (
            <ChartData loading={loading} data={isAdmin ? revenueChart.map(row => ({ ...row, revenue: Number((row.revenue * rate).toFixed(2)) })) : populationChart} title={isAdmin ? "Monthly revenue" : "Active plant trend"} subtitle={isAdmin ? currencyCode : "Plants"}><ResponsiveContainer width="100%" height={240}>
              <LineChart data={isAdmin ? revenueChart : populationChart} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey={isAdmin ? "month" : "date"} tick={chartTick} tickFormatter={isAdmin ? monthTick : value => farmDateLabel(value)} minTickGap={32} interval="preserveStartEnd" padding={{ left: 8, right: 24 }} tickMargin={10} axisLine={false} tickLine={false} height={40} />
                <YAxis tick={chartTick} tickFormatter={value => compactNumber(isAdmin ? value * rate : value)} width={66} tickMargin={8} axisLine={false} tickLine={false} />
                <Tooltip labelFormatter={isAdmin ? monthTick : farmDateLabel} formatter={(value) => [isAdmin ? fmt(value) : value, isAdmin ? "Revenue" : "Active Plants"]} />
                <Line type="linear" dataKey={isAdmin ? "revenue" : "active_plants"} stroke="hsl(var(--chart-3))" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer></ChartData>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-muted-foreground text-sm">
              {isAdmin ? "No sales data" : "No plant population data"}
            </div>
          )}
        </div>
      </div>

      {/* Crop Cycles + Incidents side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Crop Cycles */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2">
            <Leaf className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm">Crop Cycles</h3>
          </div>
          {cycles.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No crop cycles recorded</div>
          ) : (
            <div className="divide-y divide-border">
              {cycles.slice().sort((a, b) => b.planting_date?.localeCompare(a.planting_date)).map(c => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">{c.crop_type || "Pepper"} {c.variety ? `· ${c.variety}` : ""}</div>
                    <div className="text-xs text-muted-foreground">{farmDateLabel(c.planting_date)} → {c.end_date ? farmDateLabel(c.end_date) : "ongoing"} · {c.plants_planted?.toLocaleString()} plants</div>
                  </div>
                  <span className={cn("px-2 py-0.5 rounded-full text-xs font-medium border", {
                    active: "bg-success/14 text-success border-success/35",
                    completed: "bg-sky-400/14 text-sky-700 dark:text-sky-200 border-sky-300/30",
                    abandoned: "bg-muted/70 text-muted-foreground border-border",
                  }[c.status])}>{c.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Incidents */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-danger" />
            <h3 className="font-semibold text-sm">Incident History</h3>
            <span className="ml-auto text-xs text-muted-foreground">{incidents.length} total</span>
          </div>
          {incidents.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No incidents recorded</div>
          ) : (
            <div className="divide-y divide-border max-h-72 overflow-y-auto">
              {incidents.slice().sort((a, b) => b.date?.localeCompare(a.date)).map(inc => {
                const sev = severityConfig[inc.severity] || severityConfig.low;
                return (
                  <div key={inc.id} className="px-5 py-3">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", statusDot[inc.status] || "bg-muted-foreground")} />
                        <span className="text-sm font-semibold">{getIncidentTitle(inc)}</span>
                      </div>
                      <span className={cn("px-2 py-0.5 rounded text-xs font-medium border", sev.bg, sev.text, sev.border)}>{inc.severity}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {[inc.date && farmDateLabel(inc.date), getIncidentTypeLabel(inc.incident_type), formatIncidentAffectedPlants(inc)].filter(Boolean).join(" · ")}
                    </div>
                    {inc.description && <div className="text-xs text-muted-foreground mt-0.5 truncate">{inc.description}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-5 py-3 border-b border-border"><h3 className="font-semibold text-sm">Recent Sales</h3></div>
            {sales.length === 0 ? <div className="p-6 text-center text-sm text-muted-foreground">No sales recorded</div> : (
              <div className="divide-y divide-border">
                {sales.slice().sort((a, b) => b.date?.localeCompare(a.date)).slice(0, 8).map(s => (
                  <div key={s.id} className="px-5 py-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium">{s.buyer}</div>
                      <div className="text-xs text-muted-foreground">{farmDateLabel(s.date)} · {s.kg_sold} kg</div>
                    </div>
                    <span className="text-sm font-semibold text-emerald-600">{fmt(s.revenue || s.kg_sold * s.price_per_kg)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-5 py-3 border-b border-border"><h3 className="font-semibold text-sm">Recent Expenses</h3></div>
            {expenses.length === 0 ? <div className="p-6 text-center text-sm text-muted-foreground">No expenses recorded</div> : (
              <div className="divide-y divide-border">
                {expenses.slice().sort((a, b) => b.date?.localeCompare(a.date)).slice(0, 8).map(e => (
                  <div key={e.id} className="px-5 py-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium capitalize">{e.category?.replace(/_/g, " ")}</div>
                      <div className="text-xs text-muted-foreground">{farmDateLabel(e.date)} {e.description ? `· ${e.description}` : ""}</div>
                    </div>
                    <span className="text-sm font-semibold text-amber-600">{fmt(e.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2">
            <Sprout className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm">Nursery Batches</h3>
            <span className="ml-auto text-xs text-muted-foreground">{nurseryBatches.length} total</span>
          </div>
          {nurseryBatches.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No nursery batches linked to this house</div>
          ) : (
            <div className="divide-y divide-border">
              {nurseryBatches
                .slice()
                .sort((a, b) => String(b.date_planted || "").localeCompare(String(a.date_planted || "")))
                .slice(0, 6)
                .map((batch) => (
                  <div key={batch.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {batch.seed_name || "Unnamed batch"}
                        {batch.variety ? ` · ${batch.variety}` : ""}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {[batch.date_planted && farmDateLabel(batch.date_planted), `${Number(batch.seeds_planted || 0).toLocaleString()} seeds`, `${Number(batch.trays_used || 0).toLocaleString()} trays`]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {batch.date_transplanted ? (
                        <div className="text-xs text-muted-foreground mt-0.5">Transplanted: {farmDateLabel(batch.date_transplanted)}</div>
                      ) : null}
                    </div>
                    <StatusBadge status={batch.status || "active"} />
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm">Recent Nursery Logs</h3>
            <span className="ml-auto text-xs text-muted-foreground">{nurseryLogs.length} total</span>
          </div>
          {nurseryLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No nursery daily logs recorded for this house</div>
          ) : (
            <div className="divide-y divide-border max-h-72 overflow-y-auto">
              {nurseryLogs
                .slice()
                .sort((a, b) => String(b.log_date || "").localeCompare(String(a.log_date || "")))
                .slice(0, 6)
                .map((log) => (
                  <div key={log.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-semibold">{log.log_date ? farmDateLabel(log.log_date) : "Date not set"}</div>
                      <div className="text-xs text-muted-foreground">{getNurseryWateringSummary(log)}</div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{getNurseryApplicationsSummary(log)}</div>
                    {log.activities ? (
                      <div className="text-xs text-muted-foreground mt-1">{truncateText(log.activities)}</div>
                    ) : null}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Greenhouse Info */}
      <div className="bg-card rounded-xl border border-border p-5">
        <h3 className="font-semibold text-sm mb-3">Greenhouse Info</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
          <div><span className="text-muted-foreground block text-xs">Area</span><span className="font-semibold">{gh.area ? `${gh.area.toLocaleString()} m²` : "—"}</span></div>
          <div><span className="text-muted-foreground block text-xs">Plant Capacity</span><span className="font-semibold">{gh.capacity_plants ? gh.capacity_plants.toLocaleString() : "—"}</span></div>
          <div><span className="text-muted-foreground block text-xs">Cycles</span><span className="font-semibold">{cycles.length}</span></div>
          <div><span className="text-muted-foreground block text-xs">Responses</span><span className="font-semibold">{treatments.length}</span></div>
          <div><span className="text-muted-foreground block text-xs">Active Nursery Batches</span><span className="font-semibold">{activeNurseryBatches.length}</span></div>
          <div><span className="text-muted-foreground block text-xs">Latest Nursery Log</span><span className="font-semibold">{farmDateLabel(latestNurseryLog?.log_date)}</span></div>
        </div>
      </div>
    </div>
  );
}
