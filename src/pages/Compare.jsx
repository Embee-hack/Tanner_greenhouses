import { saleValue } from "@/lib/greenhouseMetrics.js";
import { ChartData } from "@/components/shared/ChartPanel.jsx";
import { greenhouseProduction } from "@/lib/greenhouseMetrics.js";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/shared/PageHeader";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/components/shared/CurrencyProvider.jsx";
import { getErrorMessage } from "@/lib/errors.js";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

export default function Compare() {
  const { fmt } = useCurrency();
  const [greenhouses, setGreenhouses] = useState([]);
  const [selected, setSelected] = useState([]);
  const [harvests, setHarvests] = useState([]);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [popLogs, setPopLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const [gh, ha, sa, ex, po, cy] = await Promise.all([
        base44.entities.Greenhouse.list("code"),
        base44.entities.HarvestRecord.list("-date"),
        base44.entities.SalesRecord.list("-date"),
        base44.entities.ExpenseRecord.list("-date"),
        base44.entities.PlantPopulationLog.list("-date"),
        base44.entities.CropCycle.list(),
      ]);
      setGreenhouses(gh);
      setHarvests(ha);
      setSales(sa);
      setExpenses(ex);
      setPopLogs(po);
      setCycles(cy);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load greenhouse comparison data."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleGh = (id) => {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 8 ? [...prev, id] : prev
    );
  };

  const latestPop = {};
  popLogs.forEach(log => {
    if (!latestPop[log.greenhouse_id] || log.date > latestPop[log.greenhouse_id].date) {
      latestPop[log.greenhouse_id] = log;
    }
  });

  const metrics = greenhouses.map(gh => {
    const ghHarvests = harvests.filter(h => h.greenhouse_id === gh.id);
    const ghSales = sales.filter(s => s.greenhouse_id === gh.id);
    const ghExpenses = expenses.filter(e => e.greenhouse_id === gh.id);
    const ghKg = ghHarvests.reduce((s, h) => s + (h.kg_harvested || 0), 0);
    const ghRevenue = ghSales.reduce((s, r) => s + (saleValue(r)), 0);
    const ghCost = ghExpenses.reduce((s, e) => s + (e.amount || 0), 0);
    const production = greenhouseProduction(gh.id,cycles,popLogs,harvests);
    const plants = production.plants.value;
    return {
      id: gh.id,
      code: gh.code,
      name: gh.name,
      yield_per_plant: production.yield_per_plant == null ? null : Number(production.yield_per_plant.toFixed(2)),
      cost_per_kg: ghKg > 0 ? Number((ghCost / ghKg).toFixed(2)) : null,
      profit: parseFloat((ghRevenue - ghCost).toFixed(2)),
      total_kg: parseFloat(ghKg.toFixed(1)),
      revenue: parseFloat(ghRevenue.toFixed(2)),
      plants,
    };
  });

  const displayMetrics = selected.length > 0 ? metrics.filter(m => selected.includes(m.id)) : metrics;

  const combinedChart = displayMetrics.map(m => ({
    name: m.code,
    yield: m.yield_per_plant,
    cost: m.cost_per_kg,
  }));
  const ranked = [...displayMetrics].sort((a, b) => (b.yield_per_plant ?? -Infinity) - (a.yield_per_plant ?? -Infinity));

  return (
    <div className="p-4 md:p-6 space-y-6">
      <PageHeader loading={loading}
        title="Greenhouse Comparison"
        subtitle="Ranked by active-cycle harvest kg per current plant count. Cost/kg and margins use all recorded house transactions; shared costs are excluded. Select up to 8 houses."
      />

      <ErrorBanner message={loadError} onRetry={load} />

      {/* Greenhouse selector */}
      <div className="bg-card rounded-xl border border-border p-4">
        <div className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Filter Greenhouses</div>
        <div className="flex flex-wrap gap-2">
          {greenhouses.map(gh => (
            <button
              key={gh.id}
              aria-pressed={selected.includes(gh.id)}
              onClick={() => toggleGh(gh.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all",
                selected.includes(gh.id)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted text-muted-foreground border-border hover:border-primary/50"
              )}
            >
              {gh.code}
            </button>
          ))}
          {selected.length > 0 && (
            <button
              onClick={() => setSelected([])}
              className="px-3 py-1.5 rounded-lg text-xs text-danger border border-danger/30 hover:bg-danger/10 transition-all"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Combined Yield vs Cost bar chart — matching the screenshot style */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-sm mb-4">Active-cycle productivity & recorded cost</h3>
          <ChartData loading={loading} title="Compare"><ResponsiveContainer width="100%" height={240}>
            <BarChart data={combinedChart} barCategoryGap="30%" barGap={3}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} label={{ value: "Yield (kg/plant)", angle: -90, position: "insideLeft", offset: 10, style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" } }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} label={{ value: "Cost/kg (₦)", angle: 90, position: "insideRight", offset: 10, style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" } }} />
              <Tooltip formatter={(v, name) => [name === "yield" ? `${v} kg/plant` : fmt(v), name === "yield" ? "Yield (kg/plant)" : "Cost/kg (₦)"]} />
              <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} formatter={n => n === "yield" ? "Yield (kg/plant)" : "Cost/kg (₦)"} />
              <Bar yAxisId="left" dataKey="yield" name="yield" fill="#22c55e" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="right" dataKey="cost" name="cost" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></ChartData>
        </div>

        {/* Ranking · active-cycle kg per plant table styled as per screenshot */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-sm">Ranking · active-cycle kg per plant</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs border-b border-border">
                  <th className="px-5 py-2.5 text-left font-semibold text-muted-foreground">GH</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-muted-foreground">Yield/Plant</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-muted-foreground">Cost/kg</th>
                  <th className="px-5 py-2.5 text-right font-semibold text-muted-foreground">Profit</th>
                </tr>
              </thead>
              <tbody>
                {loading ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-border/50">
                    {Array.from({ length: 4 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-muted animate-pulse rounded" /></td>)}
                  </tr>
                )) : ranked.map((m, i) => {
                  const top = i === 0;
                  const bottom = i === ranked.length - 1 && ranked.length > 1;
                  return (
                    <tr key={m.id} className="border-t border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-3 font-bold text-foreground">{m.code}</td>
                      <td className={cn("px-4 py-3 text-right font-semibold", top ? "text-emerald-600" : bottom ? "text-red-500" : "text-foreground")}>
                        {m.yield_per_plant != null ? `${m.yield_per_plant} kg/plant` : "—"}
                      </td>
                      <td className={cn("px-4 py-3 text-right", bottom ? "text-red-500 font-semibold" : "text-foreground")}>
                        {m.cost_per_kg != null ? fmt(m.cost_per_kg, 0) : "—"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {m.profit !== 0 || m.revenue > 0 ? (
                          <span className={cn("px-2.5 py-1 rounded-lg text-xs font-bold", m.profit > 0 ? "bg-success/14 text-success" : m.profit < 0 ? "bg-danger/14 text-danger" : "bg-warning/14 text-warning")}>
                            {fmt(m.profit)}
                          </span>
                        ) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>


    </div>
  );
}
