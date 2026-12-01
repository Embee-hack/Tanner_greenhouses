import { farmDateLabel } from '@/lib/farmDate';
import { RotateCw, Sprout, Shield } from 'lucide-react';


const dateKey = row => String(row.log_date || row.date || '').slice(0,10);
const present = (...values) => values.find(value => value != null && value !== '');
function careSummary(row) {
  const irrigation = row.irrigation_intervals == null ? null : `${row.irrigation_intervals} × ${row.irrigation_minutes_per_interval ?? '—'} min`;
  const nutrition = [present(row.nutrients_applied, row.fertilizer_name, row.fertigation_notes), row.fertigation_intervals != null ? `Fertigation: ${row.fertigation_intervals} × ${row.fertigation_minutes_per_interval ?? '—'} min` : null].filter(Boolean).join(' · ');
  const products = Array.isArray(row.spray_products) ? row.spray_products.map(product => [product.product_name || product.name, product.dosage != null && product.dosage !== '' ? `${product.dosage} ${product.unit || 'ml'}` : null].filter(Boolean).join(' ')).filter(Boolean).join(', ') : ''; 
  const spray = present(products, row.spraying_notes, row.pesticide_name, row.fungicide_name, row.pesticide_applied, row.fungicide_applied, row.activities, row.additional_notes, row.notes);
  return [['Irrigation', irrigation, RotateCw], ['Nutrition', nutrition, Sprout], ['Spray / care', spray, Shield]];
}
export default function DailyJournal({ rows, allRows, dates, identity, identityLabel, inspect, recordButton, rowActions, nursery }) {
  return <div className="field-journal grouped-journal">{dates.map(date=>{
    const entries=rows.filter(row=>dateKey(row)===date), total=allRows.filter(row=>dateKey(row)===date).length;
    const houseCount=new Set(entries.map(row=>row.greenhouse_id).filter(Boolean)).size;
    const label=date?farmDateLabel(date):'Date not recorded';
    return <section className="journal-day" aria-label={`Journal for ${label}`} key={date}>
      <header className="journal-day-heading"><h3>{date?<time dateTime={date}>{label}</time>:label}</h3><span>{total} entr{total===1?'y':'ies'}{!nursery&&` · ${houseCount} house${houseCount===1?'':'s'}`}</span></header>
      <div className="journal-column-headings" aria-hidden="true"><span>{nursery?'Entry':'Greenhouse'}</span><span>Irrigation</span><span>Nutrition</span><span>Spray / care</span><span>Actions</span></div>
      {entries.map(row=>{
        const channels=careSummary(row), hasCare=channels.some(([,value])=>value!=null&&value!=='');
        return <article key={row.id} className="journal-entry">
          <button type="button" className="journal-entry-open" aria-label={`Open ${nursery?'nursery care log':identityLabel(row)} for ${label}`} onClick={()=>inspect(row)} />
          <div className="journal-subject"><h4>{identity(row)}</h4></div>
          <div className={`journal-channels ${hasCare?'':'journal-no-care'}`}>{hasCare?channels.map(([name,value,Icon])=><div key={name}><span className="journal-channel-label"><Icon className="icon" />{name}</span><span className="journal-channel-value" title={value?String(value):undefined}>{value || '—'}</span></div>):<p>No care details recorded</p>}</div>
          <div className="journal-entry-actions">{recordButton(row,'Full entry')}{rowActions(row)}</div>
        </article>;
      })}
    </section>;
  })}</div>;
}
