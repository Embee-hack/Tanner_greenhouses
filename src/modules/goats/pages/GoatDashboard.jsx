import LivestockExplorer from '@/components/dashboard/LivestockExplorer';
import WorkspacePills from '@/components/dashboard/WorkspacePills';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import PageHeader from "@/components/shared/PageHeader.jsx";
import { useEffect, useState } from "react";
import { AlertTriangle, Baby, Fence, HeartPulse, PawPrint, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/lib/AuthContext";
import { isAdminUser } from "@/lib/roles.js";
import StatCard from "@/components/dashboard/StatCard";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import AnalyticsPanel from "@/modules/shared/AnalyticsPanel.jsx";
import { goatsClient } from "@/modules/goats/services/goatService.js";
import { formatShortDate } from "@/modules/shared/formatters.js";
import { useCurrency } from "@/components/shared/CurrencyProvider.jsx";
import { getErrorMessage } from "@/lib/errors.js";

export default function GoatDashboard() {
  const { fmt } = useCurrency();
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        const result = await goatsClient.getDashboard();
        if (!cancelled) {
          setData(result);
          setLoadError("");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(getErrorMessage(error, "Failed to load the goat dashboard."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const summary = data?.summary || {};
  const charts = data?.charts || {};
  const analytics = data?.analytics || {};

  return (
    <div className="p-4 md:p-6 space-y-6">
      <PageHeader loading={loading} title="Goat farm overview" actions={<Button asChild><Link to="/goats/weight-logs">Record a weight</Link></Button>} subtitle="Current active herd; historical charts cover the last 8 months. Registration totals include opening stock." />
      <WorkspacePills active="goats" />
      <p className="text-sm text-muted-foreground">Last recorded observation: {summary.last_recorded_date ? formatShortDate(summary.last_recorded_date) : "No observations yet"}. Missing observations remain blank.</p>
      <ErrorBanner message={loadError} onRetry={() => {
        setData(null);
        setLoading(true);
        goatsClient.getDashboard()
          .then((result) => {
            setData(result);
            setLoadError("");
          })
          .catch((error) => {
            setLoadError(getErrorMessage(error, "Failed to load the goat dashboard."));
          })
          .finally(() => setLoading(false));
      }} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Goats" value={summary.total_goats || 0} subtitle="Active goats in the herd" icon={PawPrint} color="primary" loading={loading} unavailable={Boolean(loadError)} />
        <StatCard title="Male Goats" value={summary.male_goats || 0} subtitle="Active male goats" icon={Users} color="accent" loading={loading} unavailable={Boolean(loadError)} />
        <StatCard title="Female Goats" value={summary.female_goats || 0} subtitle="Active female goats" icon={Users} color="success" loading={loading} unavailable={Boolean(loadError)} />
        <StatCard title="Awaiting kidding record" value={summary.pregnant_goats || 0} subtitle="Estimated from breeding logs" icon={HeartPulse} color="warning" loading={loading} unavailable={Boolean(loadError)} />
        <StatCard title="Kids Born This Month" value={summary.kids_born_this_month || 0} subtitle="Kidding outcomes this month" icon={Baby} color="success" loading={loading} unavailable={Boolean(loadError)} />
        <StatCard title="Active Pens" value={summary.active_pens || 0} subtitle="Pens currently in service" icon={Fence} color="primary" loading={loading} unavailable={Boolean(loadError)} />
      </div>

      <LivestockExplorer kind="goats" reference={data?.reference} loading={loading} unavailable={Boolean(loadError)} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AnalyticsPanel loading={loading} title="Herd Growth" subtitle="Cumulative herd registrations over recent months">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={charts.herd_growth || []}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Line type="linear" dataKey="goats" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </AnalyticsPanel>

        <AnalyticsPanel loading={loading} title="Births by Month" subtitle="Kids born from recorded kidding events">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={charts.births_by_month || []}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="births" fill="hsl(var(--chart-3))" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </AnalyticsPanel>

        <AnalyticsPanel loading={loading} title="Weight Trend" subtitle="Average logged weight over recent months">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={charts.weight_trend || []}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value) => [`${value} kg`, "Avg weight"]} />
              <Line type="linear" dataKey="avg_weight" stroke="hsl(var(--chart-2))" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </AnalyticsPanel>

        {isAdmin ? (
          <AnalyticsPanel loading={loading} title="Sales and Expense Trend" subtitle="Monthly goat cashflow">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={(charts.sales_trend || []).map((row, index) => ({ ...row, expense: charts.expense_trend?.[index]?.amount || 0 }))}>
                <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} tickFormatter={(value) => fmt(value)} />
                <Tooltip formatter={(value) => fmt(value)} />
                <Bar dataKey="amount" name="Sales" fill="hsl(var(--chart-1))" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="hsl(var(--chart-3))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </AnalyticsPanel>
        ) : (
          <AnalyticsPanel loading={loading} title="Herd Status Overview" subtitle="Current herd distribution by lifecycle status">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={analytics.herd_count_by_status || []}>
                <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--chart-1))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </AnalyticsPanel>
        )}
      </div>

      <AnalyticsPanel loading={loading} title="Recent Health Alerts" subtitle="Latest goat health records">
        <div className="space-y-3">
          {(summary.health_alerts || []).length === 0 ? (
            <div className="text-sm text-muted-foreground py-12 text-center">No recent goat health alerts</div>
          ) : (
            summary.health_alerts.map((alert) => (
              <div key={alert.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-danger/10 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4 text-danger" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{alert.issue_type}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {alert.goat?.tag_number || alert.goat_id || "Unassigned goat"} · {formatShortDate(alert.log_date)}
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      {alert.vet_notes || alert.treatment || alert.symptoms || "No additional notes"}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </AnalyticsPanel>
    </div>
  );
}
