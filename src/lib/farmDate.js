// Date-only values are farm calendar dates, never UTC timestamps.
export const FARM_TIME_ZONE = 'Africa/Lagos';
export const farmToday = (instant = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
export const addFarmDays = (date, amount) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
};
const fullDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: FARM_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric',
});
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: FARM_TIME_ZONE, hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h12',
});
export const ordinalDay = day => {
  const lastTwo = day % 100;
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
  return day + suffix;
};

export const farmDateLabel = value => {
  if (!value) return '—';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T12:00:00Z' : value);
  if (Number.isNaN(date.getTime())) return String(value);
  return fullDate.formatToParts(date).map(part => part.type === 'day' ? ordinalDay(Number(part.value)) : part.value).join('');
};

const farmTimeLabel = value => clock.format(new Date(value)).toUpperCase();
export const farmDateTimeLabel = value => {
  if (!value || Number.isNaN(new Date(value).getTime())) return value || '—';
  return farmDateLabel(value) + ' at ' + farmTimeLabel(value);
};

// Format date fields in shared tables without changing their raw sort or form values.
export const displayDateField = (key, value) => {
  if (typeof value !== 'string' || !/(^|_)(date|at)($|_)/.test(key)) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return farmDateLabel(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return farmDateTimeLabel(value);
  return value;
};
