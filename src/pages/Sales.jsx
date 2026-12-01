import RecordWorkspace from '@/components/workspaces/RecordWorkspace';
import RecordActions from '@/components/shared/RecordActions';
import { saleValue } from "@/lib/greenhouseMetrics.js";
import { ChartData } from "@/components/shared/ChartPanel.jsx";
import FinancialScope from "@/components/shared/FinancialScope.jsx";
import { farmToday } from "@/lib/farmDate.js";
import PaymentTerms, { paymentDefaults, paymentFields } from "@/components/finance/PaymentTerms.jsx";
import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isAdminUser } from "@/lib/roles.js";
import PageHeader from "@/components/shared/PageHeader";
import Modal from "@/components/shared/Modal";
import FormField from "@/components/shared/FormField";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, ShoppingCart, Copy, Pencil, Trash2, MoreHorizontal } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { useCurrency } from "@/components/shared/CurrencyProvider.jsx";
import { format, parseISO } from "date-fns";
import { useLocation, useNavigate } from "react-router-dom";
import { getCreatedByText } from "@/lib/createdBy.js";
import { getErrorMessage } from "@/lib/errors.js";
import { createPageUrl } from "@/utils";

const formatSaleDate = (dateStr) => {
  try {
    return format(parseISO(String(dateStr)), "d MMM yyyy");
  } catch {
    return dateStr || "—";
  }
};

const SHARED_GREENHOUSE_VALUE = "__shared__";

const defaultForm = {
  ...paymentDefaults,
  date: farmToday(),
  buyer: "",
  greenhouse_id: "",
  crop_type_id: "",
  variety_id: "",
  crop_type: "",
  variety: "",
  kg_sold: "",
  price_per_kg: "",
  notes: "",
};

const getItemLabel = (row) => {
  if (!row?.crop_type) return "—";
  const cropLabel = row.variety ? `${row.crop_type} · ${row.variety}` : row.crop_type;
  return row.sale_grade ? `${cropLabel} · ${row.sale_grade}` : cropLabel;
};

const formatMonthLabel = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || "Unknown";
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(date);
};

const formatMonthTick = (monthKey) => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || "";
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(date);
};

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

const positiveHash = (value) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
};

const buildItemColorMap = labels => new Map(labels.map((label,i)=>[label, `hsl(var(--chart-${i % 5 + 1}))`]));

const getSalesRowDateValue = (row) =>
  String(row?.created_date || row?.updated_date || row?.date || "");

const getDailyGroupSelectionState = (rows, selectedIds) => {
  const ids = rows.map((row) => row.id).filter(Boolean);
  const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
  const someSelected = ids.some((id) => selectedIds.includes(id)) && !allSelected;
  return allSelected ? true : someSelected ? "indeterminate" : false;
};

export default function Sales() {
  const { fmt, symbol } = useCurrency();
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  const location = useLocation();
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [greenhouses, setGreenhouses] = useState([]);
  const [cropTypes, setCropTypes] = useState([]);
  const [varieties, setVarieties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [inspectionRecord,setInspectionRecord] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteDialog, setDeleteDialog] = useState(null); // { mode: "single" | "bulk", ids: [] }
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [productFilter, setProductFilter] = useState("__all__");
  const [sortBy, setSortBy] = useState("date_desc");
  const [chartMetric, setChartMetric] = useState("kg");
  const [expandedDates, setExpandedDates] = useState([]);

  const load = async () => {
    try {
      setLoading(true);
      const [sa, gh, ct, cv] = await Promise.all([
        base44.entities.SalesRecord.list("-date"),
        base44.entities.Greenhouse.list("code"),
        base44.entities.CropType.list("name"),
        base44.entities.CropVariety.list("name"),
      ]);
      setRecords(sa);
      setGreenhouses(gh);
      setCropTypes(ct);
      setVarieties(cv);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load sales records."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('sale');
    const record = id && records.find(item=>item.id===id);
    if(!record)return;
    setInspectionRecord(record);
    navigate(createPageUrl('Sales'), {replace:true});
  }, [location.search, navigate, records]);

  const ghMap = Object.fromEntries(greenhouses.map((g) => [g.id, g]));
  const cropTypeMap = Object.fromEntries(cropTypes.map((c) => [c.id, c]));
  const varietiesByCropType = varieties.reduce((acc, item) => {
    const key = item.crop_type_id || "__none__";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
  const availableVarieties = form.crop_type_id ? (varietiesByCropType[form.crop_type_id] || []) : [];

  const productOptions = useMemo(() => {
    const labels = new Set();
    records.forEach((row) => {
      const label = getItemLabel(row);
      if (label !== "—") labels.add(label);
    });
    return Array.from(labels).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter(row => !search || `${row.buyer || ""} ${row.crop_type || ""} ${row.notes || ""} ${row.id}`.toLowerCase().includes(search.toLowerCase())).filter((row) => {
      const monthKey = String(row.date || "").slice(0, 7);
      if (monthFilter && monthKey !== monthFilter) return false;
      if (productFilter !== "__all__" && getItemLabel(row) !== productFilter) return false;
      return true;
    });
  }, [records, monthFilter, productFilter, search]);

  const sortedRecords = useMemo(() => {
    const sorted = [...filteredRecords];
    sorted.sort((a, b) => {
      const dateA = String(a.date || "");
      const dateB = String(b.date || "");
      const loggedCompare = getSalesRowDateValue(b).localeCompare(getSalesRowDateValue(a));

      if (sortBy === "date_desc") {
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return loggedCompare;
      }
      if (sortBy === "date_asc") {
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return loggedCompare;
      }
      if (sortBy === "product_az") {
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        const itemCompare = getItemLabel(a).localeCompare(getItemLabel(b));
        if (itemCompare !== 0) return itemCompare;
        return loggedCompare;
      }
      if (sortBy === "product_za") {
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        const itemCompare = getItemLabel(b).localeCompare(getItemLabel(a));
        if (itemCompare !== 0) return itemCompare;
        return loggedCompare;
      }

      return 0;
    });
    return sorted;
  }, [filteredRecords, sortBy]);
  const filteredIds = sortedRecords.map((r) => r.id).filter(Boolean);
  const filtersActive = Boolean(search) || Boolean(monthFilter) || productFilter !== "__all__";

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => filteredIds.includes(id)));
  }, [sortedRecords]);

  const groupedRecords = useMemo(() => {
    const groups = new Map();

    sortedRecords.forEach((row) => {
      const dateKey = String(row.date || "__undated__");
      if (!groups.has(dateKey)) {
        groups.set(dateKey, {
          date: dateKey,
          rows: [],
          totalKg: 0,
          totalRevenue: 0,
          buyers: new Set(),
        });
      }

      const group = groups.get(dateKey);
      group.rows.push(row);
      group.totalKg += Number(row.kg_sold || 0);
      group.totalRevenue += Number(row.revenue || (row.kg_sold || 0) * (row.price_per_kg || 0));
      if (String(row.buyer || "").trim()) {
        group.buyers.add(String(row.buyer).trim());
      }
    });

    return Array.from(groups.values()).map((group) => ({
      ...group,
      buyerCount: group.buyers.size,
    }));
  }, [sortedRecords]);

  useEffect(() => {
    setExpandedDates((current) => {
      const validDates = current.filter((value) => groupedRecords.some((group) => group.date === value));
      if (validDates.length > 0) return validDates;
      return groupedRecords.length > 0 ? [groupedRecords[0].date] : [];
    });
  }, [groupedRecords]);

  const getCropTypeIdByName = (name) =>
    cropTypes.find((item) => String(item.name || "").toLowerCase() === String(name || "").toLowerCase())?.id || "";

  const getVarietyIdByName = (cropTypeId, name) =>
    varieties.find(
      (item) =>
        item.crop_type_id === cropTypeId &&
        String(item.name || "").toLowerCase() === String(name || "").toLowerCase()
    )?.id || "";

  const buildSalePayload = (source) => {
    const kg = parseFloat(source.kg_sold) || 0;
    const price = parseFloat(source.price_per_kg) || 0;
    const selectedCropType = cropTypeMap[source.crop_type_id];
    const selectedVariety = varieties.find((v) => v.id === source.variety_id);

    return {
      ...paymentFields(source),
      date: source.date || farmToday(),
      buyer: String(source.buyer || "").trim(),
      greenhouse_id: source.greenhouse_id || null,
      crop_type_id: source.crop_type_id || null,
      variety_id: source.variety_id || null,
      crop_type: selectedCropType?.name || source.crop_type || "",
      variety: selectedVariety?.name || source.variety || "",
      kg_sold: kg,
      price_per_kg: price,
      revenue: parseFloat((kg * price).toFixed(2)),
      notes: String(source.notes || "").trim() || null,
    };
  };

  const openCreate = () => {
    setEditItem(null);
    setForm({ ...defaultForm, date: farmToday() });
    setError("");
    setShowModal(true);
  };

  const openEdit = (row) => {
    const derivedCropTypeId = row.crop_type_id || getCropTypeIdByName(row.crop_type);
    const derivedVarietyId = row.variety_id || getVarietyIdByName(derivedCropTypeId, row.variety);

    setEditItem(row);
    setForm({
      ...defaultForm,
      ...row,
      greenhouse_id: row.greenhouse_id || "",
      crop_type_id: derivedCropTypeId || "",
      variety_id: derivedVarietyId || "",
      crop_type: row.crop_type || "",
      variety: row.variety || "",
      kg_sold: row.kg_sold != null ? String(row.kg_sold) : "",
      price_per_kg: row.price_per_kg != null ? String(row.price_per_kg) : "",
      notes: row.notes || "",
    });
    setError("");
    setShowModal(true);
  };

  const handleSave = async () => {
    setError("");
    setSaving(true);
    try {
      const payload = buildSalePayload(form);
      if (editItem?.id) {
        await base44.entities.SalesRecord.update(editItem.id, payload);
      } else {
        await base44.entities.SalesRecord.create(payload);
      }
      setSaving(false);
      setShowModal(false);
      setEditItem(null);
      load();
    } catch (err) {
      setSaving(false);
      setError(err?.data?.error || err?.message || "Failed to save sale record.");
    }
  };

  const handleDuplicate = async (row) => {
    setError("");
    setDuplicatingId(row.id);
    try {
      await base44.entities.SalesRecord.create(buildSalePayload({
        ...row,
        notes: row.notes || "",
      }));
      load();
    } catch (err) {
      setError(err?.data?.error || err?.message || "Failed to duplicate sale.");
    } finally {
      setDuplicatingId("");
    }
  };

  const toggleSelectOne = (id, checked) => {
    if (!id) return;
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        return [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
  };

  const toggleSelectGroup = (rows, checked) => {
    const ids = rows.map((row) => row.id).filter(Boolean);
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
      return;
    }
    setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
  };

  const requestDeleteSingle = (id) => {
    if (!id) return;
    setDeleteDialog({ mode: "single", ids: [id] });
  };

  const requestDeleteBulk = () => {
    if (selectedIds.length === 0) return;
    setDeleteDialog({ mode: "bulk", ids: selectedIds });
  };

  const handleConfirmDelete = async () => {
    const ids = deleteDialog?.ids || [];
    if (ids.length === 0) return;

    setDeleting(true);
    setError("");
    try {
      await Promise.all(ids.map((id) => base44.entities.SalesRecord.delete(id)));
      setDeleteDialog(null);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      await load();
    } catch (err) {
      setError(err?.data?.error || err?.message || "Failed to delete sale record(s).");
    } finally {
      setDeleting(false);
    }
  };

  const totalRevenue = records.reduce((s, r) => s + (saleValue(r)), 0);
  const totalKg = records.reduce((s, r) => s + (r.kg_sold || 0), 0);
  const avgPrice = totalKg > 0 ? totalRevenue / totalKg : 0;
  const filteredRevenue = sortedRecords.reduce((s, r) => s + (saleValue(r)), 0);
  const filteredKg = sortedRecords.reduce((s, r) => s + (r.kg_sold || 0), 0);
  const filteredAvgPrice = filteredKg > 0 ? filteredRevenue / filteredKg : 0;
  const filteredBuyers = new Set(sortedRecords.map((r) => String(r.buyer || "").trim()).filter(Boolean)).size;

  const itemSummaries = useMemo(() => {
    const map = new Map();
    sortedRecords.forEach((row) => {
      const label = getItemLabel(row);
      if (label === "—") return;
      const current = map.get(label) || { label, salesCount: 0, kg: 0, revenue: 0 };
      current.salesCount += 1;
      current.kg += Number(row.kg_sold || 0);
      current.revenue += Number(row.revenue || (row.kg_sold || 0) * (row.price_per_kg || 0));
      map.set(label, current);
    });
    return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
  }, [sortedRecords]);

  const itemSeries = useMemo(() => {
    const visible = itemSummaries.length > 4 ? [...itemSummaries.slice(0,3), { label: "Other products", kg: itemSummaries.slice(3).reduce((sum,item)=>sum+item.kg,0), revenue: itemSummaries.slice(3).reduce((sum,item)=>sum+item.revenue,0) }] : itemSummaries;
    const labels = visible.map((item) => item.label);
    const colorMap = buildItemColorMap(labels);
    return visible.map((item) => ({
      label: item.label,
      dataKeyKg: `series_kg_${positiveHash(item.label)}`,
      dataKeyRevenue: `series_revenue_${positiveHash(item.label)}`,
      color: colorMap.get(item.label) || "hsl(145 63% 36%)",
      totalKg: item.kg,
      totalRevenue: item.revenue,
    }));
  }, [itemSummaries]);

  const monthlyItemChart = useMemo(() => {
    const last12MonthKeys = getLast12MonthKeys();
    const seriesByLabel = new Map(itemSeries.map((item) => [item.label, item]));
    const monthMap = new Map(
      last12MonthKeys.map((monthKey) => {
        const point = {
          month: monthKey,
          monthLabel: formatMonthLabel(monthKey),
          salesCount: 0,
          totalKg: 0,
          totalRevenue: 0,
        };
        itemSeries.forEach((item) => {
          point[item.dataKeyKg] = null;
          point[item.dataKeyRevenue] = null;
        });
        return [monthKey, point];
      })
    );

    sortedRecords.forEach((row) => {
      if (!row.date) return;
      const monthKey = row.date.slice(0, 7);
      if (!monthMap.has(monthKey)) return;
      const itemLabel = getItemLabel(row);
      const itemConfig = seriesByLabel.get(itemLabel) || seriesByLabel.get("Other products");
      if (!itemConfig) return;

      const point = monthMap.get(monthKey);
      const kg = Number(row.kg_sold || 0);
      const revenue = Number(row.revenue || kg * Number(row.price_per_kg || 0));

      point[itemConfig.dataKeyKg] = Number((point[itemConfig.dataKeyKg] || 0) + kg);
      point[itemConfig.dataKeyRevenue] = Number((point[itemConfig.dataKeyRevenue] || 0) + revenue);
      point.totalKg += kg;
      point.totalRevenue += revenue;
      point.salesCount += 1;
    });

    return last12MonthKeys
      .map((monthKey) => monthMap.get(monthKey))
      .map((point) => ({
        ...point,
        totalKg: Number(point.totalKg.toFixed(1)),
        totalRevenue: Number(point.totalRevenue.toFixed(2)),
      }));
  }, [sortedRecords, itemSeries]);

  return (
    <div className="p-4 md:p-6 space-y-6">
      <PageHeader loading={loading}
        title="Sales Records"
        subtitle={
          isAdmin
            ? filtersActive
              ? `${fmt(filteredRevenue)} filtered · ${sortedRecords.length} records`
              : `${fmt(totalRevenue)} total · avg ${fmt(avgPrice, 2)}/kg`
            : `${sortedRecords.length} sales record${sortedRecords.length === 1 ? "" : "s"}`
        }
        actions={
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="w-4 h-4" /> Record Sale
          </Button>
        }
      />

      {isAdmin && <FinancialScope sales={records} />}
      <ErrorBanner message={loadError} onRetry={load} />

      {error && (
        <div className="bg-danger/10 text-danger text-sm rounded-lg px-4 py-2">
          {error}
        </div>
      )}

      <section aria-label="Summary and filters" className="space-y-5 mb-6">
      <div className="bg-card border border-border rounded-xl p-4 md:p-5 space-y-4">
        <div className="grid md:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
          <FormField label="Search sales"><Input aria-label="Search sales" placeholder="Buyer, product or reference" value={search} onChange={e=>setSearch(e.target.value)} /></FormField>
          <FormField label="Month">
            <Input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            />
          </FormField>
          <FormField label="Product">
            <Select value={productFilter} onValueChange={setProductFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All products" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All products</SelectItem>
                {productOptions.map((label) => (
                  <SelectItem key={label} value={label}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="Sort by">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date_desc">Date: newest first</SelectItem>
                <SelectItem value="date_asc">Date: oldest first</SelectItem>
                <SelectItem value="product_az">Item within day: A to Z</SelectItem>
                <SelectItem value="product_za">Item within day: Z to A</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <Button
            variant="outline"
            onClick={() => {
              setMonthFilter("");
              setProductFilter("__all__");
              setSortBy("date_desc");
            }}
            disabled={!filtersActive && sortBy === "date_desc"}
          >
            Reset
          </Button>
        </div>

        <div className={`grid grid-cols-2 gap-3 ${isAdmin ? "md:grid-cols-4" : ""}`}>
          <div className="rounded-xl bg-muted/40 border border-border px-3 py-2.5">
            <div className="text-xs text-muted-foreground">Records</div>
            <div className="text-lg font-semibold">{sortedRecords.length}</div>
          </div>
          <div className="rounded-xl bg-muted/40 border border-border px-3 py-2.5">
            <div className="text-xs text-muted-foreground">Total Sold</div>
            <div className="text-lg font-semibold">{filteredKg.toFixed(1)} kg</div>
          </div>
          {isAdmin && (
            <>
              <div className="rounded-xl bg-muted/40 border border-border px-3 py-2.5">
                <div className="text-xs text-muted-foreground">Revenue</div>
                <div className="text-lg font-semibold">{fmt(filteredRevenue, 2)}</div>
              </div>
              <div className="rounded-xl bg-muted/40 border border-border px-3 py-2.5">
                <div className="text-xs text-muted-foreground">Avg Price</div>
                <div className="text-lg font-semibold">{fmt(filteredAvgPrice, 2)}/kg</div>
              </div>
            </>
          )}
        </div>
      </div>


      {isAdmin && monthlyItemChart.length > 0 && itemSeries.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-semibold text-base">Monthly Item Sales Trends</h3>
              <p className="text-sm text-muted-foreground">Last 12 months, split by item.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-sm text-muted-foreground">
                {filteredBuyers} buyer{filteredBuyers === 1 ? "" : "s"} · {itemSeries.length} item{itemSeries.length === 1 ? "" : "s"}
              </div>
              <div className="inline-flex rounded-lg border border-border p-1 bg-muted/40">
                <Button
                  size="sm"
                  variant={chartMetric === "kg" ? "default" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setChartMetric("kg")}
                >
                  kg sold
                </Button>
                <Button
                  size="sm"
                  variant={chartMetric === "revenue" ? "default" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setChartMetric("revenue")}
                >
                  Revenue
                </Button>
              </div>
            </div>
          </div>

          <ChartData loading={loading} title="Monthly sales by product" data={monthlyItemChart.map(p=>({ Month: p.monthLabel, "Total kg": p.salesCount ? p.totalKg : null, "Sale value (NGN)": p.salesCount ? p.totalRevenue : null, ...Object.fromEntries(itemSeries.map(item=>[item.label, p[chartMetric === "kg" ? item.dataKeyKg : item.dataKeyRevenue]])) }))}><ResponsiveContainer width="100%" height={260}>
            <LineChart data={monthlyItemChart}>
              <CartesianGrid vertical={false} strokeDasharray="0" stroke="hsl(var(--chart-1))" />
              <XAxis dataKey="month" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} tickFormatter={formatMonthTick} />
              <YAxis
                tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }}
                tickFormatter={(value) => chartMetric === "kg" ? Number(value).toFixed(0) : fmt(value, 0)}
                label={{
                  value: chartMetric === "kg" ? "kg sold" : `revenue (${symbol})`,
                  angle: -90,
                  position: "insideLeft",
                  offset: 8,
                  style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" },
                }}
              />
              <Tooltip
                formatter={(value, name) =>
                  chartMetric === "kg"
                    ? [`${Number(value || 0).toFixed(1)} kg`, name]
                    : [fmt(Number(value || 0), 2), name]
                }
                labelFormatter={(label, payload) => {
                  const point = payload?.[0]?.payload;
                  if (!point) return formatMonthLabel(label);
                  return `${point.monthLabel} · ${point.totalKg.toFixed(1)} kg total · ${fmt(point.totalRevenue, 2)} revenue`;
                }}
              />
              <Legend />
              {itemSeries.map((item, index) => (
                <Line
                  key={item.label}
                  type="linear"
                  dataKey={chartMetric === "kg" ? item.dataKeyKg : item.dataKeyRevenue}
                  name={item.label}
                  strokeDasharray={index % 2 ? "6 3" : undefined}
                  stroke={item.color}
                  strokeWidth={2.2}
                  dot={{ r: 2.5, strokeWidth: 1 }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer></ChartData>

          {itemSeries.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {itemSeries.map((item) => (
                <div key={item.label} className="rounded-full border border-border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground inline-flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}: {chartMetric === "kg" ? `${item.totalKg.toFixed(1)} kg` : fmt(item.totalRevenue, 2)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}


      </section>

      <RecordWorkspace inspectRecord={inspectionRecord} data={sortedRecords} loading={loading} error={loadError} onRowClick={openEdit} columns={[{key:'__select',label:'',render:(_,row)=><Checkbox checked={selectedIds.includes(row.id)} onCheckedChange={checked=>toggleSelectOne(row.id,checked===true)} aria-label={`Select sale ${row.id}`} />},{key:'buyer',label:'Buyer'},{key:'crop_type',label:'Product'},{key:'greenhouse_id',label:'House',render:value=>ghMap[value]?.code||'Shared'},{key:'date',label:'Date'},{key:'kg_sold',label:'Sold kg'},...(isAdmin?[{key:'revenue',label:'Sale value',render:(_,row)=>fmt(saleValue(row))}]:[]),{key:'payment_status',label:'Payment status'},{key:'actions',label:'Actions',render:(_,row)=><RecordActions ariaLabel={`Actions for sale ${row.id}`} onEdit={()=>openEdit(row)} onDelete={()=>requestDeleteSingle(row.id)} extraActions={[{label:'Duplicate',onSelect:()=>handleDuplicate(row)}]} />}]} />
      <section aria-label="Daily grouped sales report" className="space-y-5">
<h2 className="text-lg font-semibold">Daily grouped sales report</h2>
      {!loading && records.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No sales records"
          description="Record your first sale."
          action={<Button onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Record Sale</Button>}
        />
      ) : !loading && groupedRecords.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-5 py-10 text-center">
          <div className="text-base font-semibold text-foreground">No sales match these filters</div>
          <div className="text-sm text-muted-foreground mt-1">Try another month or item, or reset the log filters.</div>
        </div>
      ) : (
        <div className="space-y-3">
          <Accordion type="multiple" value={expandedDates} onValueChange={setExpandedDates} className="space-y-3">
            {groupedRecords.map((group) => (
              <AccordionItem key={group.date} value={group.date} className="rounded-xl border border-border bg-card px-4">
                <div className="flex items-start gap-3">
                  <div className="pt-4" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      checked={getDailyGroupSelectionState(group.rows, selectedIds)}
                      onCheckedChange={(checked) => toggleSelectGroup(group.rows, checked === true)}
                      aria-label={`Select sales for ${formatSaleDate(group.date)}`}
                    />
                  </div>
                  <AccordionTrigger className="py-4 hover:no-underline">
                    <div className="flex flex-1 flex-col gap-3 text-left md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="text-base font-semibold text-foreground">{formatSaleDate(group.date)}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {group.rows.length} sale record{group.rows.length === 1 ? "" : "s"} · {group.buyerCount} buyer{group.buyerCount === 1 ? "" : "s"}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
                        <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
                          <div className="text-[max(0.6875rem,var(--reading-font-min,0rem))] text-muted-foreground">Total Sold</div>
                          <div className="text-sm font-semibold text-foreground">{group.totalKg.toFixed(1)} kg</div>
                        </div>
                        <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
                          <div className="text-[max(0.6875rem,var(--reading-font-min,0rem))] text-muted-foreground">Revenue</div>
                          <div className="text-sm font-semibold text-foreground">{fmt(group.totalRevenue, 2)}</div>
                        </div>
                      </div>
                    </div>
                  </AccordionTrigger>
                </div>
                <AccordionContent className="pl-11">
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          <th className="px-4 py-3 w-10" />
                          <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Buyer</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Item Sold</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">House</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">kg Sold</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">{symbol}/kg</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Revenue</th>
                          <th className="px-4 py-3 w-12" />
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((row) => (
                          <tr key={row.id} className="border-b border-border/50 last:border-b-0">
                            <td className="px-4 py-3">
                              <Checkbox
                                checked={selectedIds.includes(row.id)}
                                onCheckedChange={(checked) => toggleSelectOne(row.id, checked === true)}
                                aria-label={`Select sale ${row.id}`}
                              />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-start gap-2 min-w-0">
                                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-[max(0.625rem,var(--reading-font-min,0rem))] font-bold flex items-center justify-center flex-shrink-0">
                                  {String(row.buyer || "?")[0].toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm text-foreground">{row.buyer || "—"}</div>
                                  <div className="text-xs text-muted-foreground mt-0.5">{getCreatedByText(row)}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-success/14 text-success border border-success/30 whitespace-nowrap">
                                {getItemLabel(row)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-muted text-muted-foreground">
                                {row.greenhouse_id ? (ghMap[row.greenhouse_id]?.code ?? row.greenhouse_id) : "All"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="text-sm font-medium text-foreground">
                                {row.kg_sold != null ? Number(row.kg_sold).toFixed(1) : "—"} <span className="text-xs text-muted-foreground font-normal">kg</span>
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="text-sm text-muted-foreground">{fmt(row.price_per_kg, 2)}</span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="text-sm font-bold text-foreground">
                                {fmt(saleValue(row), 2)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex justify-end">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      aria-label="Open sale actions"
                                    >
                                      <MoreHorizontal className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-40">
                                    <DropdownMenuItem onSelect={() => openEdit(row)}>
                                      <Pencil className="w-4 h-4" />
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => handleDuplicate(row)}
                                      disabled={duplicatingId === row.id || deleting}
                                    >
                                      <Copy className="w-4 h-4" />
                                      {duplicatingId === row.id ? "Duplicating..." : "Duplicate"}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => requestDeleteSingle(row.id)}
                                      disabled={deleting}
                                      className="text-danger focus:text-danger"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}


      
</section>
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 right-6 z-40">
          <div className="rounded-xl border border-border bg-card/95 backdrop-blur shadow-lg px-3 py-3 flex items-center gap-2">
            <span className="text-sm text-muted-foreground pr-1">{selectedIds.length} selected</span>
            <Button variant="outline" size="sm" onClick={() => setSelectedIds([])} disabled={deleting}>
              Clear
            </Button>
            <Button size="sm" variant="destructive" onClick={requestDeleteBulk} disabled={deleting}>
              <Trash2 className="w-4 h-4 mr-1" />
              Delete
            </Button>
          </div>
        </div>
      )}

      <Modal formValue={form} open={showModal} onClose={() => { setShowModal(false); setEditItem(null); }} title={editItem ? "Edit Sale" : "Record Sale"}>
        <div className="space-y-4">
          {error && <div className="bg-danger/10 text-danger text-sm rounded-lg px-4 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Date" required>
              <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </FormField>
            <FormField label="Buyer" required>
              <Input value={form.buyer} onChange={e => setForm(f => ({ ...f, buyer: e.target.value }))} placeholder="Buyer name" />
            </FormField>
          </div>
          <FormField label="Greenhouse (optional)">
            <Select
              value={form.greenhouse_id || SHARED_GREENHOUSE_VALUE}
              onValueChange={(value) => setForm((f) => ({ ...f, greenhouse_id: value === SHARED_GREENHOUSE_VALUE ? "" : value }))}
            >
              <SelectTrigger><SelectValue placeholder="All / shared" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SHARED_GREENHOUSE_VALUE}>All / shared</SelectItem>
                {greenhouses.map(g => <SelectItem key={g.id} value={g.id}>{g.code} — {g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Crop Type" required>
              <Select
                value={form.crop_type_id}
                onValueChange={(v) => {
                  const selectedCropType = cropTypeMap[v];
                  setForm((f) => ({
                    ...f,
                    crop_type_id: v,
                    crop_type: selectedCropType?.name || "",
                    variety_id: "",
                    variety: "",
                  }));
                }}
              >
                <SelectTrigger><SelectValue placeholder={cropTypes.length ? "Select crop type" : "No crop types yet"} /></SelectTrigger>
                <SelectContent>
                  {cropTypes.map((cropType) => (
                    <SelectItem key={cropType.id} value={cropType.id}>{cropType.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Variety (optional)">
              <Select
                value={form.variety_id || "__none__"}
                onValueChange={(v) => {
                  if (v === "__none__") {
                    setForm((f) => ({ ...f, variety_id: "", variety: "" }));
                    return;
                  }
                  const selectedVariety = varieties.find((item) => item.id === v);
                  setForm((f) => ({
                    ...f,
                    variety_id: v,
                    variety: selectedVariety?.name || "",
                  }));
                }}
                disabled={!form.crop_type_id || availableVarieties.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !form.crop_type_id
                        ? "Select crop type first"
                        : availableVarieties.length
                        ? "Select variety"
                        : "No varieties for selected crop"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No variety</SelectItem>
                  {availableVarieties.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="kg Sold" required>
              <Input type="number" value={form.kg_sold} onChange={e => setForm(f => ({ ...f, kg_sold: e.target.value }))} placeholder="0.0" step="0.1" />
            </FormField>
            <FormField label={`Price per kg (NGN)`} required>
              <Input type="number" value={form.price_per_kg} onChange={e => setForm(f => ({ ...f, price_per_kg: e.target.value }))} placeholder="0.00" step="0.01" />
            </FormField>
          </div>
          {form.kg_sold && form.price_per_kg && (
            <div className="bg-success/10 text-success text-sm rounded-lg px-4 py-2 font-semibold">
              Revenue: {fmt(parseFloat(form.kg_sold) * parseFloat(form.price_per_kg), 2)}
            </div>
          )}
          <PaymentTerms form={form} setForm={setForm} editing={Boolean(editItem)} record={editItem} />
          <FormField label="Notes">
            <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setShowModal(false); setEditItem(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.buyer || !form.crop_type_id || !form.kg_sold || !form.price_per_kg}>
              {saving ? "Saving…" : editItem ? "Save Changes" : "Record Sale"}
            </Button>
          </div>
        </div>
      </Modal>

      <AlertDialog open={!!deleteDialog} onOpenChange={(open) => { if (!open) setDeleteDialog(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteDialog?.mode === "bulk" ? "Delete selected sales?" : "Delete this sale?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialog?.mode === "bulk"
                ? `This will permanently delete ${deleteDialog?.ids?.length || 0} sale records. This action cannot be undone.`
                : "This sale record will be permanently deleted. This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="bg-danger hover:bg-danger/90"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
