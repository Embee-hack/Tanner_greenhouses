// Keep chart labels readable at both workspace reading sizes.
export const chartTick = {
  fontSize: 'max(0.75rem, var(--reading-font-min, 0rem))',
  fill: 'hsl(var(--muted-foreground))',
};
export const compactNumber = value => new Intl.NumberFormat('en', {
  notation: 'compact', maximumFractionDigits: 1,
}).format(Number(value));
export const monthTick = value => {
  const date = new Date(`${String(value).slice(0, 7)}-15T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit' }).format(date);
};
