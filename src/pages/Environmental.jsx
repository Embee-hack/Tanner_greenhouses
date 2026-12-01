import { ChartData } from "@/components/shared/ChartPanel.jsx";
import { farmToday, farmDateLabel } from '@/lib/farmDate.js';
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/workspaces/RecordWorkspace";
import Modal from "@/components/shared/Modal";
import FormField from "@/components/shared/FormField";
import EmptyState from "@/components/shared/EmptyState";
import DeleteConfirmDialog from "@/components/shared/DeleteConfirmDialog.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import RecordActions from "@/components/shared/RecordActions.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Thermometer } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { getErrorMessage } from "@/lib/errors.js";

const defaultForm = { greenhouse_id: "", date: farmToday(), time: "", temperature_c: "", humidity_pct: "", co2_ppm: "", light_lux: "", notes: "" };
const ALL_GREENHOUSES_VALUE = "__all__";

export default function Environmental() {
  const [records, setRecords] = useState([]);
  const [greenhouses, setGreenhouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedGh, setSelectedGh] = useState(ALL_GREENHOUSES_VALUE);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const [logs, gh] = await Promise.all([
        base44.entities.EnvironmentalLog.list("-date", 300),
        base44.entities.Greenhouse.list("code"),
      ]);
      setRecords(logs);
      setGreenhouses(gh);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load environmental logs."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const ghMap = Object.fromEntries(greenhouses.map(g => [g.id, g]));

  const openCreateModal = () => {
    setEditItem(null);
    setForm({ ...defaultForm, date: farmToday() });
    setError("");
    setShowModal(true);
  };

  const openEditModal = (record) => {
    setEditItem(record);
    setForm({
      ...defaultForm,
      ...record,
      temperature_c: record.temperature_c != null ? String(record.temperature_c) : "",
      humidity_pct: record.humidity_pct != null ? String(record.humidity_pct) : "",
      co2_ppm: record.co2_ppm != null ? String(record.co2_ppm) : "",
      light_lux: record.light_lux != null ? String(record.light_lux) : "",
    });
    setError("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditItem(null);
    setForm({ ...defaultForm, date: farmToday() });
    setError("");
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        temperature_c: form.temperature_c ? parseFloat(form.temperature_c) : null,
        humidity_pct: form.humidity_pct ? parseFloat(form.humidity_pct) : null,
        co2_ppm: form.co2_ppm ? parseFloat(form.co2_ppm) : null,
        light_lux: form.light_lux ? parseFloat(form.light_lux) : null,
      };
      if (editItem) {
        await base44.entities.EnvironmentalLog.update(editItem.id, payload);
      } else {
        await base44.entities.EnvironmentalLog.create(payload);
      }
      closeModal();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save environmental reading."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setDeleting(true);
    try {
      await base44.entities.EnvironmentalLog.delete(deleteItem.id);
      setDeleteItem(null);
      if (editItem?.id === deleteItem.id) {
        closeModal();
      }
      await load();
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to delete environmental reading."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = selectedGh !== ALL_GREENHOUSES_VALUE ? records.filter(r => r.greenhouse_id === selectedGh) : records;

  // Chart data (last 20 entries for selected gh)
  const chartData = filtered.slice(0, 20).reverse().map(r => ({
    date: r.date,
    temp: r.temperature_c,
    humidity: r.humidity_pct,
  }));

  const columns = [
    { key: "date", label: "Date" },
    { key: "time", label: "Time", render: v => v || "—" },
    { key: "greenhouse_id", label: "Greenhouse", render: v => ghMap[v]?.code ?? "—" },
    { key: "temperature_c", label: "Temp (°C)", align: "right", render: v => v != null ? v.toFixed(1) : "—" },
    { key: "humidity_pct", label: "Humidity (%)", align: "right", render: v => v != null ? v.toFixed(1) : "—" },
    { key: "co2_ppm", label: "CO₂ (ppm)", align: "right", render: v => v != null ? v.toFixed(0) : "—" },
    { key: "light_lux", label: "Light (lux)", align: "right", render: v => v != null ? v.toLocaleString() : "—" },
    {
      key: "id",
      label: "Actions",
      render: (_, row) => (
        <RecordActions
          onEdit={() => openEditModal(row)}
          onDelete={() => setDeleteItem(row)}
          ariaLabel={`Actions for environmental reading on ${farmDateLabel(row.date)}`}
        />
      ),
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <PageHeader loading={loading}
        title="Environmental Logs"
        subtitle={`${records.length} readings`}
        actions={
          <div className="flex items-center gap-2">
            <Select value={selectedGh} onValueChange={setSelectedGh}>
              <SelectTrigger className="w-36"><SelectValue placeholder="All GH" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_GREENHOUSES_VALUE}>All</SelectItem>
                {greenhouses.map(g => <SelectItem key={g.id} value={g.id}>{g.code}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={openCreateModal} className="gap-1.5">
              <Plus className="w-4 h-4" /> Log Reading
            </Button>
          </div>
        }
      />

      <ErrorBanner message={loadError} onRetry={load} />

      {chartData.length > 1 && (
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-sm mb-4">Temperature & Humidity Trend</h3>
          <ChartData loading={loading} title="Environmental"><ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="0" stroke="hsl(var(--chart-1))" />
              <XAxis dataKey="date" tickFormatter={farmDateLabel} minTickGap={24} tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} label={{ value: "Temp (°C)", angle: -90, position: "insideLeft", offset: 10, style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" } }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))' }} label={{ value: "Humidity (%)", angle: 90, position: "insideRight", offset: 10, style: { fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))', fill: "hsl(var(--muted-foreground))" } }} />
              <Tooltip labelFormatter={farmDateLabel} />
              <Legend />
              <Line yAxisId="left" type="linear" dataKey="temp" stroke="hsl(var(--chart-3))" strokeWidth={2} name="Temp (°C)" dot={false} />
              <Line yAxisId="right" type="linear" dataKey="humidity" stroke="hsl(var(--chart-2))" strokeWidth={2} name="Humidity (%)" dot={false} />
            </LineChart>
          </ResponsiveContainer></ChartData>
        </div>
      )}

      {!loading && records.length === 0 ? (
        <EmptyState icon={Thermometer} title="No environmental logs" description="Log readings from your greenhouses." action={<Button onClick={openCreateModal}><Plus className="w-4 h-4 mr-1" />Log Reading</Button>} />
      ) : (
        <DataTable columns={columns} data={filtered} loading={loading} error={loadError} />
      )}

      <Modal formValue={form} open={showModal} onClose={closeModal} title={editItem ? "Edit Environmental Reading" : "Log Environmental Reading"}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Greenhouse" required>
              <Select value={form.greenhouse_id} onValueChange={v => setForm(f => ({ ...f, greenhouse_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{greenhouses.map(g => <SelectItem key={g.id} value={g.id}>{g.code}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Date" required>
              <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Time">
              <Input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
            </FormField>
            <FormField label="Temperature (°C)">
              <Input type="number" value={form.temperature_c} onChange={e => setForm(f => ({ ...f, temperature_c: e.target.value }))} placeholder="25.0" step="0.1" />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Humidity (%)">
              <Input type="number" value={form.humidity_pct} onChange={e => setForm(f => ({ ...f, humidity_pct: e.target.value }))} placeholder="65" step="0.1" />
            </FormField>
            <FormField label="CO₂ (ppm)">
              <Input type="number" value={form.co2_ppm} onChange={e => setForm(f => ({ ...f, co2_ppm: e.target.value }))} placeholder="400" />
            </FormField>
            <FormField label="Light (lux)">
              <Input type="number" value={form.light_lux} onChange={e => setForm(f => ({ ...f, light_lux: e.target.value }))} placeholder="5000" />
            </FormField>
          </div>
          <FormField label="Notes">
            <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional..." />
          </FormField>
          {error ? <div className="bg-danger/10 text-danger text-sm rounded-lg px-4 py-2">{error}</div> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.greenhouse_id || !form.date}>
              {saving ? "Saving…" : editItem ? "Save Changes" : "Log Reading"}
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmDialog
        open={!!deleteItem}
        onOpenChange={(open) => {
          if (!open) setDeleteItem(null);
        }}
        title="Delete this environmental reading?"
        description="This reading will be removed from the log. This action cannot be undone."
        confirmLabel="Delete Reading"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
