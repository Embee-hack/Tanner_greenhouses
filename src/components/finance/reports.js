import { farmDateLabel, farmDateTimeLabel } from '../../lib/farmDate.js';
export const cents = value => {
  const [whole, fraction = ''] = String(value || '0').split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
};
export const decimal = value => `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
export const formatMoney = (value, currency = 'NGN') => {
  const [whole, fraction = '00'] = String(value ?? '0').split('.');
  return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction.padEnd(2, '0').slice(0, 2)}`;
};
export const totals = debts => {
  const groups = new Map();
  debts.filter(d => d.status !== 'void').forEach(d => {
    const key = `${d.currency}:${d.direction}`;
    const group = groups.get(key) || { currency: d.currency, direction: d.direction, principal: 0n, paid: 0n, outstanding: 0n, overdue: 0n, count: 0 };
    group.principal += cents(d.principal); group.paid += cents(d.amount_paid); group.outstanding += cents(d.outstanding);
    if (d.overdue) group.overdue += cents(d.outstanding);
    group.count++; groups.set(key, group);
  });
  return [...groups.values()].map(g => ({ ...g, principal: decimal(g.principal), paid: decimal(g.paid), outstanding: decimal(g.outstanding), overdue: decimal(g.overdue) }));
};
export const download = (content, name, type) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const csvCell = value => {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
export const exportDebts = debts => {
  const rows = [['Debt ID', 'Customer / supplier', 'Direction', 'Module', 'Currency', 'Original amount', 'Paid', 'Outstanding', 'Issued', 'Due', 'Status', 'Overdue days', 'Reference', 'Notes']];
  debts.forEach(d => rows.push([d.id, d.party.name, d.direction, d.module, d.currency, d.principal, d.amount_paid, d.outstanding, d.issued_date, d.due_date, d.status, d.days_overdue, d.reference, d.notes]));
  download('\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n'), 'debt-report.csv', 'text/csv;charset=utf-8');
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const exportStatement = (party, debts) => {
  const sumRows = totals(debts).map(g => `<tr><td>${g.direction === 'receivable' ? 'Owed to us' : 'We owe'}</td><td>${escape(g.currency)}</td><td>${formatMoney(g.principal, g.currency)}</td><td>${formatMoney(g.paid, g.currency)}</td><td>${formatMoney(g.outstanding, g.currency)}</td><td>${formatMoney(g.overdue, g.currency)}</td></tr>`).join('');
  const sections = debts.map(d => `<section><h2>${escape(d.reference || d.id)} · ${escape(d.module)} · ${d.direction === 'receivable' ? 'Owed to us' : 'We owe'}</h2><p>Issued ${escape(farmDateLabel(d.issued_date))} · Due ${escape(farmDateLabel(d.due_date))} · ${escape(d.status)}${d.overdue ? ` · ${d.days_overdue} days overdue` : ''}</p><p>Original: ${formatMoney(d.principal, d.currency)} · Paid: ${formatMoney(d.amount_paid, d.currency)} · Outstanding: ${formatMoney(d.outstanding, d.currency)}</p><p>${escape(d.notes || '')}</p>${d.voided_at ? `<p>Voided: ${escape(d.void_reason)}</p>` : ''}<table><thead><tr><th>Payment date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status / correction</th></tr></thead><tbody>${d.payments.map(p => `<tr><td>${escape(farmDateLabel(p.payment_date))}</td><td>${formatMoney(p.amount, d.currency)}</td><td>${escape(p.method)}</td><td>${escape(p.reference)}</td><td>${p.reversed_at ? `Reversed: ${escape(p.reversal_reason)}` : 'Recorded'}</td></tr>`).join('') || '<tr><td colspan="5">No payments recorded</td></tr>'}</tbody></table></section>`).join('');
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Account statement</title><style>body{font:14px system-ui;color:#182a23;margin:40px;max-width:1100px}h1{font-size:28px}h2{font-size:17px}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border-bottom:1px solid #cbd5d0;padding:10px;text-align:left}section{margin-top:30px;break-inside:avoid}button{padding:10px 18px}@media print{button{display:none}body{margin:12mm}}</style><button onclick="window.print()">Print / save as PDF</button><h1>Tanner Farm · Account statement</h1><h2>${escape(party.name)}</h2><p>${escape(party.email)} ${escape(party.phone)}</p><p>${escape(party.address)}</p><p>Generated ${escape(farmDateTimeLabel(new Date()))} · Africa/Lagos. All recorded transactions and payments; currencies shown separately.</p><table><thead><tr><th>Direction</th><th>Currency</th><th>Original</th><th>Paid</th><th>Outstanding</th><th>Overdue</th></tr></thead><tbody>${sumRows}</tbody></table>${sections}</html>`;
  download(html, `statement-${party.name.replace(/[^a-z0-9]/gi, '-').slice(0, 60)}.html`, 'text/html;charset=utf-8');
};
