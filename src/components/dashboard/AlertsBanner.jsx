import { useState } from "react";
import { AlertCircle, Bell, X, TrendingDown, Package, Bug, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { farmDateLabel } from "@/lib/farmDate.js";
import { cn } from "@/lib/utils";
import { getIncidentTitle, getIncidentTypeLabel, isIncidentActive } from "@/lib/incidents.js";

function generateAlerts(harvests, incidents, expenses, inventoryItems = [], greenhouses = [], cycles = [], includeFinanceAlerts = true) {
  const alerts = [];
  const now = Date.now();
  const days30 = 30 * 24 * 60 * 60 * 1000;
  const days7 = 7 * 24 * 60 * 60 * 1000;

  // Preserve the recorded severity and include every unresolved incident once.
  incidents.filter(i => isIncidentActive(i.status)).forEach(inc => {
    const severity = String(inc.severity || "").trim().toLowerCase();
    const houseIds = new Set([inc.greenhouse_id, ...(inc.greenhouse_ids || [])]);
    const houses = greenhouses.filter(h => houseIds.has(h.id)).map(h => h.code).join(", ");
    alerts.push({
      id: `incident-${inc.id}`,
      priority: ["critical", "high", "medium", "low"].includes(severity) ? severity : "info",
      label: severity || "Severity not recorded",
      category: "incident",
      message: getIncidentTitle(inc),
      detail: [houses || "Unassigned greenhouse", getIncidentTypeLabel(inc.incident_type), inc.date && farmDateLabel(inc.date)].filter(Boolean).join(" · "),
      href: `/Incidents?incident=${encodeURIComponent(inc.id)}`,
      icon: inc.incident_type === "pest" || inc.incident_type === "disease" ? Bug : AlertCircle,
    });
  });

  // ─── CRITICAL: inventory below reorder level ──────────────────────────────
  inventoryItems
    .filter(item => item.reorder_level != null && item.quantity_in_stock <= item.reorder_level)
    .forEach(item => {
      const criticallyLow = item.quantity_in_stock === 0 || item.quantity_in_stock <= item.reorder_level * 0.5;
      alerts.push({
        id: `inv-low-${item.id}`,
        priority: criticallyLow ? "critical" : "high",
        category: "inventory",
        message: `${criticallyLow ? "OUT / CRITICALLY LOW" : "Low stock"}: ${item.name} — ${item.quantity_in_stock} ${item.unit} remaining (reorder at ${item.reorder_level})`,
        icon: Package,
      });
    });

  // ─── HIGH: no harvest in last 7 days for active greenhouses ───────────────
  const activeGHIds = new Set(
    greenhouses.filter(g => g.status === "active").map(g => g.id)
  );
  const recentHarvestGH = new Set(
    harvests
      .filter(h => h.date && (now - new Date(h.date).getTime()) < days7)
      .map(h => h.greenhouse_id)
  );
  const noRecentHarvest = [...activeGHIds].filter(id => !recentHarvestGH.has(id));
  if (noRecentHarvest.length > 0) {
    const names = noRecentHarvest
      .slice(0, 3)
      .map(id => greenhouses.find(g => g.id === id)?.code || id)
      .join(", ");
    alerts.push({
      id: "no-harvest-7d",
      priority: "medium",
      category: "performance",
      message: `No harvest in last 7 days: ${names}${noRecentHarvest.length > 3 ? ` +${noRecentHarvest.length - 3} more` : ""}`,
      icon: TrendingDown,
    });
  }

  // ─── MEDIUM: active cycles with no harvest in 30 days ─────────────────────
  const recentHarvest30GH = new Set(
    harvests
      .filter(h => h.date && (now - new Date(h.date).getTime()) < days30)
      .map(h => h.greenhouse_id)
  );
  const activeCycleGHsNoHarvest = cycles
    .filter(c => c.status === "active" && !recentHarvest30GH.has(c.greenhouse_id))
    .slice(0, 2);
  if (activeCycleGHsNoHarvest.length > 0) {
    const names = activeCycleGHsNoHarvest
      .map(c => greenhouses.find(g => g.id === c.greenhouse_id)?.code || c.greenhouse_id)
      .join(", ");
    alerts.push({
      id: "cycle-no-harvest-30d",
      priority: "medium",
      category: "performance",
      message: `Active crop cycles with no harvest in 30 days: ${names}`,
      icon: TrendingDown,
    });
  }

  // ─── MEDIUM: surge in expenses this month ─────────────────────────────────
  if (includeFinanceAlerts) {
    const thisMonth = new Date().toISOString().slice(0, 7);
    const lastMonth = new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().slice(0, 7);
    const thisMonthExp = expenses.filter(e => e.date?.startsWith(thisMonth)).reduce((s, e) => s + (e.amount || 0), 0);
    const lastMonthExp = expenses.filter(e => e.date?.startsWith(lastMonth)).reduce((s, e) => s + (e.amount || 0), 0);
    if (lastMonthExp > 0 && thisMonthExp > lastMonthExp * 1.3) {
      alerts.push({
        id: "expense-surge",
        priority: "medium",
        category: "finance",
        message: `Expense surge: This month's spending is ${Math.round((thisMonthExp / lastMonthExp - 1) * 100)}% higher than last month`,
        icon: Zap,
      });
    }
  }

  const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  return alerts.sort((a, b) => order[a.priority] - order[b.priority]);
}

const PRIORITY_CONFIG = {
  critical: {
    container: "bg-danger/10 border-danger/25",
    badge: "bg-danger/14 text-danger border border-danger/30",
    icon: "text-danger",
    dot: "bg-red-500",
    label: "CRITICAL",
  },
  high: {
    container: "bg-danger/10 border-danger/25",
    badge: "bg-danger/10 text-danger",
    icon: "text-danger",
    dot: "bg-red-600",
    label: "HIGH",
  },
  medium: {
    container: "bg-warning/10 border-warning/25",
    badge: "bg-warning/14 text-warning border border-warning/30",
    icon: "text-warning",
    dot: "bg-yellow-500",
    label: "MEDIUM",
  },
  low: {
    container: "bg-primary/5 border-primary/25",
    badge: "bg-primary text-primary-foreground",
    icon: "text-primary",
    label: "LOW",
  },
  info: {
    container: "bg-sky-400/10 border-sky-300/25",
    badge: "bg-sky-400/14 text-sky-700 dark:text-sky-200 border border-sky-300/30",
    icon: "text-sky-700 dark:text-sky-300",
    dot: "bg-blue-400",
    label: "INFO",
  },
};

export default function AlertsBanner({
  harvests = [],
  incidents = [],
  expenses = [],
  inventoryItems = [],
  greenhouses = [],
  cycles = [],
  includeFinanceAlerts = true,
  children,
}) {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(new Set());
  const allAlerts = generateAlerts(harvests, incidents, expenses, inventoryItems, greenhouses, cycles, includeFinanceAlerts);
  const alerts = allAlerts.filter(a => !dismissed.has(a.id));

  const criticalCount = alerts.filter(a => a.priority === "critical").length;
  const highCount = alerts.filter(a => a.priority === "high").length;


  return (
    <section aria-label="Needs attention" className="console-glass bg-card/85 border rounded-xl overflow-hidden">
      {/* Banner header */}
      <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-border/70 bg-muted/30">
        <Bell className="w-4 h-4 text-muted-foreground" />
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide flex-1">Needs attention</span>
        {criticalCount > 0 && (
          <span className="text-[max(0.625rem,var(--reading-font-min,0rem))] font-bold bg-danger/10 text-danger px-2 py-0.5 rounded-full">{criticalCount} CRITICAL</span>
        )}
        {highCount > 0 && (
          <span className="text-[max(0.625rem,var(--reading-font-min,0rem))] font-bold bg-danger/10 text-danger px-2 py-0.5 rounded-full">{highCount} HIGH</span>
        )}
        <span className="text-xs text-muted-foreground">{alerts.length} alerts{dismissed.size > 0 ? ` · ${dismissed.size} hidden this visit` : ""}</span>
      </div>

      {alerts.length === 0 && <p className="px-5 py-4 text-sm text-muted-foreground">{dismissed.size ? "All alerts hidden for this visit. Records remain unresolved." : "No alerts in the loaded records."}</p>}
      {/* Alert list */}
      <div className="divide-y divide-border/50">
        {(expanded ? alerts : alerts.slice(0, 2)).map(alert => {
          const cfg = PRIORITY_CONFIG[alert.priority] || PRIORITY_CONFIG.info;
          const Icon = alert.icon;
          return (
            <div
              key={alert.id}
              data-alert-id={alert.id}
              className={cn("flex items-start gap-3 px-5 py-3 border-l-4 transition-colors hover:bg-muted/20", cfg.container)}
              style={{
                borderLeftColor: {
                  critical: "#efa8af",
                  high: "#efa8af",
                  medium: "#ecd68b",
                  info: "#aec7ef",
                  low: "#aec7ef",
                }[alert.priority]
              }}
            >
              <div className={cn("mt-0.5 flex-shrink-0", cfg.icon)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={cn("text-[max(0.625rem,var(--reading-font-min,0rem))] font-bold px-1.5 py-0.5 rounded", cfg.badge)}>
                    {alert.label || cfg.label}
                  </span>
                  <span className="text-[max(0.625rem,var(--reading-font-min,0rem))] text-muted-foreground uppercase tracking-wide">{alert.category}</span>
                </div>
                <p className="text-sm text-foreground font-semibold mt-1 leading-snug">{alert.message}</p>
                {alert.detail && <p className="text-xs text-muted-foreground mt-1">{alert.detail}</p>}
                <Link className="inline-block mt-2 text-sm font-semibold text-primary underline underline-offset-2" to={alert.href || ({ inventory: "/Inventory", performance: "/Harvests", finance: "/Expenses" }[alert.category] || "/Incidents")}> {alert.category === "incident" ? "View incident" : "View records"}</Link>
              </div>
              <button
                aria-label={`Dismiss ${alert.category} alert`}
                onClick={() => setDismissed(d => new Set([...d, alert.id]))}
                className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 mt-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      {alerts.length > 2 && <button aria-expanded={expanded} className="w-full text-left px-5 py-3 border-t text-sm font-medium text-primary" onClick={()=>setExpanded(v=>!v)}>{expanded ? "Show fewer alerts" : `Show all ${alerts.length} alerts`}</button>}
      {children}
    </section>
  );
}
