import { Input } from '@/components/ui/input';
import { Check, Plus } from 'lucide-react';
import { farmDateLabel, ordinalDay } from '@/lib/farmDate.js';
import StatusBadge from '@/components/shared/StatusBadge';

export default function AttendanceRoster({ dates, date, onDateChange, rows, shown, workerName, recordButton, rowActions, cardProps, onMarkDailySheet }) {
  const counts = rows.reduce((total, row) => {
    const status = String(row.status || '').toLowerCase();
    total[status === 'present' ? 'present' : status === 'absent' ? 'absent' : 'other']++;
    return total;
  }, { present: 0, absent: 0, other: 0 });
  return <>
    <div className="attendance-header">
      <span><Check className="icon" /></span>
      <div><h2>The daily roll call.</h2><p>Review one day at a time. Start a daily sheet to mark attendance.</p></div>
      {onMarkDailySheet && <button type="button" className="btn btn-primary" onClick={() => onMarkDailySheet(date)}><Plus className="icon" />Mark daily sheet</button>}
    </div>
    <div className="roster-dates" aria-label="Attendance dates">
      {dates.map(value => <button key={value} type="button" aria-label={`Attendance for ${farmDateLabel(value)}`} aria-pressed={date === value} className={date === value ? 'selected' : ''} onClick={() => onDateChange(value)}>
        <small>{new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })}</small>
        <strong>{ordinalDay(Number(value.slice(8, 10)))}</strong><span>{farmDateLabel(value).split(' ').slice(1).join(' ')}</span>
      </button>)}
      <label>Choose date<Input type="date" value={date} onChange={event => { if(event.target.value) onDateChange(event.target.value); }} /></label>
    </div>
    <div className="attendance-summary" aria-label="Attendance totals for selected date">
      {[['present', 'present'], ['absent', 'absent'], ['other', 'other statuses']].map(([key, label]) => <div className="wf-number" key={key}><strong>{counts[key]}</strong><span>{label}</span></div>)}
    </div>
    <section className="roster-list" aria-label={`Attendance on ${farmDateLabel(date)}`}>
      {shown.map(row => {
        const name = workerName(row);
        const initials = String(name).split(/\s+/).slice(0, 2).map(part => part[0]).join('');
        return <article key={row.id} {...cardProps(row)}>
          <span className="person-avatar" aria-hidden="true">{initials}</span><strong>{name}</strong>
          <StatusBadge status={row.status} /><span className="roster-checkin">{row.check_in_time ? `Check-in ${row.check_in_time}` : 'No check-in time'}</span>
          {recordButton(row, 'View entry')}{rowActions(row)}
        </article>;
      })}
      {!rows.length && <div className="wf-empty"><h2>No entries for this date</h2><p>Choose another date or mark a daily sheet. Missing entries do not mean a worker was absent.</p></div>}
    </section>
  </>;
}
