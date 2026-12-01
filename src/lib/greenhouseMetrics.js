import { farmDateLabel } from './farmDate.js';
const count = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
export const activePlantCount = (greenhouseId, cycles = [], logs = []) => {
  const active = cycles.filter(c => c.greenhouse_id === greenhouseId && c.status === 'active');
  if (!active.length) return { value: null, source: 'No active crop cycle', complete: false };
  const latest = logs.filter(l => l.greenhouse_id === greenhouseId && (!l.cycle_id || active.some(c => c.id === l.cycle_id)) && (!l.date || !active.every(c => c.planting_date && l.date < c.planting_date)))
    .sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  if (latest && count(latest.active_plants) != null) return { value: count(latest.active_plants), source: `Population count · ${latest.date ? farmDateLabel(latest.date) : 'undated'}`, complete: true };
  const values = active.map(c => count(c.plants_planted));
  return { value: values.every(v => v != null) ? values.reduce((a,b) => a+b,0) : null, source: 'Active-cycle planting count · estimate', complete: values.every(v => v != null) };
};
export const saleValue = row => count(row.revenue) ?? (Number(row.kg_sold || 0) * Number(row.price_per_kg || 0));
export const greenhouseProduction = (greenhouseId, cycles, logs, harvests) => {
  const plants = activePlantCount(greenhouseId, cycles, logs);
  const active = cycles.filter(c => c.greenhouse_id === greenhouseId && c.status === 'active');
  const activeHarvests = harvests.filter(h => h.greenhouse_id === greenhouseId && (h.cycle_id ? active.some(c => c.id === h.cycle_id) : active.some(c => c.planting_date && h.date >= c.planting_date)));
  const kg = activeHarvests.reduce((sum,h) => sum + Number(h.kg_harvested || 0),0);
  return { plants, kg, yield_per_plant: plants.value > 0 && activeHarvests.length ? kg / plants.value : null, excluded_harvests: harvests.filter(h => h.greenhouse_id === greenhouseId).length - activeHarvests.length };
};
export const reconcileSales = (sales = [], harvests = []) => {
  const ids = new Set(harvests.map(h=>h.id));
  const linked = sales.filter(s=>s.harvest_record_id && ids.has(s.harvest_record_id));
  const independent = sales.filter(s=>!s.harvest_record_id);
  const unmatched = sales.filter(s=>s.harvest_record_id && !ids.has(s.harvest_record_id));
  return { total: sales.reduce((sum,s)=>sum+saleValue(s),0), linked: linked.reduce((sum,s)=>sum+saleValue(s),0), independent: independent.reduce((sum,s)=>sum+saleValue(s),0), unmatched: unmatched.reduce((sum,s)=>sum+saleValue(s),0), linked_count: linked.length, independent_count: independent.length, unmatched_count: unmatched.length };
};
