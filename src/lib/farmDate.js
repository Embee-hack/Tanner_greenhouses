// Date-only values are farm calendar dates, never UTC timestamps.
export const FARM_TIME_ZONE = 'Africa/Lagos';
export const farmToday = (instant = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
export const addFarmDays = (date, amount) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
};
export const farmDateLabel = (value, options = {}) => {
  if (!value) return '—';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T12:00:00Z` : value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('en-GB', { timeZone: FARM_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric', ...options }).format(date);
};
