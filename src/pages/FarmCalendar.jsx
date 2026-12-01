import RecordInfo from '@/components/shared/RecordInfo';
import { farmToday } from "@/lib/farmDate.js";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useLocation, useNavigate } from "react-router-dom";
import PageHeader from "@/components/shared/PageHeader";
import Modal from "@/components/shared/Modal";
import FormField from "@/components/shared/FormField";
import DeleteConfirmDialog from "@/components/shared/DeleteConfirmDialog.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import RecordActions from "@/components/shared/RecordActions.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, endOfWeek, isSameMonth, isSameDay, parseISO
} from "date-fns";
import { getErrorMessage } from "@/lib/errors.js";
import { createPageUrl } from "@/utils";

const EVENT_TYPES = ["planting","harvest","treatment","inspection","maintenance","other"];
const EVENT_COLORS = {
  planting: "bg-success/20 text-success border-success/40",
  harvest: "bg-primary/20 text-primary border-primary/40",
  treatment: "bg-warning/20 text-warning border-warning/40",
  inspection: "bg-sky-400/20 text-sky-700 dark:text-sky-200 border-sky-300/40",
  maintenance: "bg-purple-400/20 text-purple-700 dark:text-purple-200 border-purple-300/40",
  other: "bg-muted text-muted-foreground border-border",
};
const DOT_COLORS = {
  planting: "bg-success",
  harvest: "bg-primary",
  treatment: "bg-warning",
  inspection: "bg-blue-500",
  maintenance: "bg-purple-500",
  other: "bg-muted-foreground",
};

const defaultForm = { title: "", date: "", end_date: "", event_type: "other", greenhouse_id: "", description: "" };
const ALL_GREENHOUSES_VALUE = "__all__";

const parseEventDate = (value) => {
  if (!value) return null;
  try {
    const parsed = parseISO(String(value));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
};

const getEventRange = (event) => {
  const start = parseEventDate(event?.date);
  const end = parseEventDate(event?.end_date || event?.date);
  if (!start || !end) return null;
  return start.getTime() <= end.getTime() ? { start, end } : { start: end, end: start };
};

const formatEventRange = (event) => {
  const range = getEventRange(event);
  if (!range) return "Date not set";
  if (isSameDay(range.start, range.end)) return format(range.start, "do MMMM yyyy");
  return `${format(range.start, "do MMMM yyyy")} - ${format(range.end, "do MMMM yyyy")}`;
};

export default function FarmCalendar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date(`${farmToday()}T12:00:00`));
  const [events, setEvents] = useState([]);
  const [greenhouses, setGreenhouses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editEvent, setEditEvent] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [detailEvent,setDetailEvent] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    try {
      const [ev, gh] = await Promise.all([
        base44.entities.CalendarEvent.list("-date", 500),
        base44.entities.Greenhouse.list("code"),
      ]);
      setEvents(ev);
      setGreenhouses(gh);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load calendar events."));
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('event');
    const event=id&&events.find(item=>item.id===id);
    if(!event)return;
    setDetailEvent(event);
    navigate(createPageUrl('FarmCalendar'),{replace:true});
  },[events,location.search,navigate]);

  const ghMap = Object.fromEntries(greenhouses.map(g => [g.id, g]));

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const getEventsForDay = (day) =>
    events.filter((event) => {
      const range = getEventRange(event);
      if (!range) return false;
      const dayValue = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
      const startValue = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate()).getTime();
      const endValue = new Date(range.end.getFullYear(), range.end.getMonth(), range.end.getDate()).getTime();
      return dayValue >= startValue && dayValue <= endValue;
    });

  const openAdd = (day = null) => {
    setEditEvent(null);
    setError("");
    setForm({ ...defaultForm, date: day ? format(day, "yyyy-MM-dd") : farmToday() });
    setShowModal(true);
  };

  const openEdit = (ev) => {
    setEditEvent(ev);
    setError("");
    setForm({ ...defaultForm, ...ev, greenhouse_id: ev.greenhouse_id || "" });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (form.end_date && form.end_date < form.date) {
      setError("End date cannot be earlier than the start date.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const data = { ...form, greenhouse_id: form.greenhouse_id || null, end_date: form.end_date || null };
      if (editEvent) {
        await base44.entities.CalendarEvent.update(editEvent.id, data);
      } else {
        await base44.entities.CalendarEvent.create(data);
      }
      setShowModal(false);
      load();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save calendar event."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;

    setDeleting(true);
    try {
      await base44.entities.CalendarEvent.delete(deleteItem.id);
      setDeleteItem(null);
      await load();
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to delete calendar event."));
    } finally {
      setDeleting(false);
    }
  };

  const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  return (
    <div className="p-4 md:p-6 space-y-4">
      <PageHeader
        title="Farm Calendar"
        subtitle={format(currentDate, "MMMM yyyy")}
        actions={
          <div className="flex items-center gap-2">
            <button aria-label="Previous month" onClick={() => setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))} className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setCurrentDate(new Date(`${farmToday()}T12:00:00`))} className="px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-muted transition-colors font-medium">Today</button>
            <button aria-label="Next month" onClick={() => setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))} className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
            <Button size="sm" onClick={() => openAdd()} className="gap-1.5 ml-2">
              <Plus className="w-4 h-4" /> Add Event
            </Button>
          </div>
        }
      />

      <ErrorBanner message={loadError} onRetry={load} />

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {EVENT_TYPES.map(t => (
          <div key={t} className="flex items-center gap-1.5">
            <div className={cn("w-2 h-2 rounded-full", DOT_COLORS[t])} />
            <span className="text-xs text-muted-foreground capitalize">{t}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar grid */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border overflow-hidden">
          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-border">
            {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>
            ))}
          </div>
          {/* Days */}
          <div className="grid grid-cols-7">
            {days.map((day, idx) => {
              const dayEvents = getEventsForDay(day);
              const inMonth = isSameMonth(day, currentDate);
              const isSelected = selectedDay && isSameDay(day, selectedDay);
              const todayDay = format(day,"yyyy-MM-dd") === farmToday();
              return (
                <div
                  key={idx}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  className={cn(
                    "min-h-[80px] p-1.5 border-b border-r border-border/50 cursor-pointer transition-colors",
                    !inMonth && "opacity-40",
                    isSelected && "bg-primary/10",
                    !isSelected && "hover:bg-muted/40"
                  )}
                >
                  <button type="button" aria-label={format(day, 'EEEE do MMMM yyyy')} aria-current={todayDay ? 'date' : undefined} aria-pressed={Boolean(isSelected)} onClick={event=>{event.stopPropagation();setSelectedDay(isSelected ? null : day);}} className={cn(
                    "w-9 h-9 flex items-center justify-center text-xs font-semibold rounded-full mb-1",
                    todayDay ? "bg-primary text-primary-foreground" : "text-foreground"
                  )}>
                    {format(day, "do")}
                  </button>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 2).map(ev => (
                      <button type="button" aria-label={`Open ${ev.title}`}
                        key={ev.id}
                        onClick={e => { e.stopPropagation(); setDetailEvent(ev); }}
                        className={cn("text-[max(0.625rem,var(--reading-font-min,0rem))] px-1.5 py-0.5 rounded border truncate cursor-pointer hover:opacity-80", EVENT_COLORS[ev.event_type] || EVENT_COLORS.other)}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[max(0.625rem,var(--reading-font-min,0rem))] text-muted-foreground px-1">+{dayEvents.length - 2} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Side panel */}
        <div className="bg-card rounded-xl border border-border p-4 flex flex-col">
          {selectedDay ? (
            <>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-sm">{format(selectedDay, "EEEE, do MMMM yyyy")}</h3>
                <button onClick={() => openAdd(selectedDay)} className="text-xs text-primary hover:underline flex items-center gap-0.5">
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
              {selectedDayEvents.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">No events this day</div>
              ) : (
                <div className="space-y-2 overflow-y-auto">
                  {selectedDayEvents.map(ev => (
                    <div tabIndex={0} onClick={e=>{if(!e.target.closest('button,a,input,select,textarea,summary,[role=menuitem],[role=checkbox]'))setDetailEvent(ev);}} onKeyDown={e=>{if(e.target===e.currentTarget&&['Enter',' '].includes(e.key)){e.preventDefault();setDetailEvent(ev);}}} key={ev.id} className={cn("p-3 rounded-lg border text-xs", EVENT_COLORS[ev.event_type] || EVENT_COLORS.other)}>
                      <div className="font-semibold mb-0.5">{ev.title}</div>
                      <div className="capitalize opacity-80">{ev.event_type}{ev.greenhouse_id && ` · ${ghMap[ev.greenhouse_id]?.code}`}</div>
                      <div className="mt-1 opacity-70">{formatEventRange(ev)}</div>
                      {ev.description && <div className="mt-1 opacity-70">{ev.description}</div>}
                      <div className="mt-2 flex justify-end">
                        <RecordActions
                          onEdit={() => openEdit(ev)}
                          onDelete={() => setDeleteItem(ev)}
                          ariaLabel={`Actions for ${ev.title}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
              <div>Click a day to view events</div>
              <div className="text-xs">{events.length} total events</div>
            </div>
          )}
        </div>
      </div>

      <Modal open={Boolean(detailEvent)} onClose={()=>setDetailEvent(null)} title="Calendar event details">{detailEvent&&<><RecordInfo fields={[{label:'Event',value:detailEvent.title},{label:'Date',value:formatEventRange(detailEvent)},{label:'Type',value:detailEvent.event_type},{label:'Greenhouse',value:ghMap[detailEvent.greenhouse_id]?.code},{label:'Description',value:detailEvent.description}]} /><div className="record-info-actions"><Button onClick={()=>{const event=detailEvent;setDetailEvent(null);requestAnimationFrame(()=>openEdit(event));}}>Edit</Button></div></>}</Modal>
      <Modal formValue={form} open={showModal} onClose={() => setShowModal(false)} title={editEvent ? "Edit Event" : "Add Calendar Event"}>
        <div className="space-y-4">
          <FormField label="Title" required>
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Event title" />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Date" required>
              <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </FormField>
            <FormField label="End Date">
              <Input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Type" required>
              <Select value={form.event_type} onValueChange={v => setForm(f => ({ ...f, event_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{EVENT_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Greenhouse">
              <Select
                value={form.greenhouse_id || ALL_GREENHOUSES_VALUE}
                onValueChange={(value) => setForm((f) => ({ ...f, greenhouse_id: value === ALL_GREENHOUSES_VALUE ? "" : value }))}
              >
                <SelectTrigger><SelectValue placeholder="All / N/A" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_GREENHOUSES_VALUE}>All / N/A</SelectItem>
                  {greenhouses.map(g => <SelectItem key={g.id} value={g.id}>{g.code}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <FormField label="Description">
            <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional details" />
          </FormField>
          {error ? <div className="bg-danger/10 text-danger text-sm rounded-lg px-4 py-2">{error}</div> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.title || !form.date}>
              {saving ? "Saving…" : editEvent ? "Save Changes" : "Add Event"}
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmDialog
        open={!!deleteItem}
        onOpenChange={(open) => {
          if (!open) setDeleteItem(null);
        }}
        title="Delete this calendar event?"
        description="This calendar event will be removed from the schedule. This action cannot be undone."
        confirmLabel="Delete Event"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
