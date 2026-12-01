import { activeFinanceKeys, livestockEnabled } from '@/lib/farmAvailability.js';
import { useFieldControl } from "@/components/shared/FieldContext.jsx";
import { farmToday, farmDateLabel, farmDateTimeLabel } from '@/lib/farmDate.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import { Plus, RefreshCw, Download, Wallet } from 'lucide-react';
import { financeClient } from '@/api/moduleClient';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';
import AccessDenied from '@/components/AccessDenied';
import PageHeader from '@/components/shared/PageHeader';
import DataTable from '@/components/shared/DataTable';
import ErrorBanner from '@/components/shared/ErrorBanner';
import Modal from '@/components/shared/Modal';
import FormField from '@/components/shared/FormField';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { decimal, cents, exportDebts, exportStatement, formatMoney, totals } from '@/components/finance/reports';

const day = farmToday;
const selectStyle = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';
const moduleOptions = [['all', 'All farm sections'], ['greenhouse', 'Greenhouse'], ['poultry', 'Poultry'], ['goats', 'Goat Farm'], ['shared', 'Shared / general']].filter(([key]) => key === 'all' || activeFinanceKeys.includes(key));
function Choice({ value, onChange, options, label }) {
  const field = useFieldControl({ 'aria-label': label });
  return <select {...field} aria-label={label} className={selectStyle} value={value} onChange={e => onChange(e.target.value)}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>;
}
function Field({ label, value, onChange, type = 'text', required, ...props }) {
  return <FormField label={label} required={required}><Input aria-label={label} required={required} type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} {...props} /></FormField>;
}
const sourcePath = debt => ({ greenhouse_sale: `/Sales?sale=${debt.source_id}`, greenhouse_expense: `/Expenses?expense=${debt.source_id}`, poultry_sale: '/poultry/sales', poultry_expense: '/poultry/expenses', goats_sale: '/goats/sales', goats_expense: '/goats/expenses' }[debt.source_type]);

const paymentMethod = method => ({ bank: 'Bank transfer', cash: 'Cash', other: 'Other', opening_balance: 'Opening payment' }[method] || method);
const auditDetail = (entry, currency) => {
  const d = entry.details || {};
  if (entry.action === 'created') return `Original amount ${formatMoney(d.principal, currency)}. Opening payment ${formatMoney(d.opening_paid, currency)}.`;
  if (entry.action === 'payment_recorded') return `${formatMoney(d.amount, currency)} · ${paymentMethod(d.method)} · Payment date ${farmDateLabel(d.payment_date)}.`;
  if (entry.action === 'payment_reversed') return `${formatMoney(d.amount, currency)} reversed. Reason: ${d.reason}`;
  if (entry.action === 'terms_updated') return `Due date: ${farmDateLabel(d.before?.due_date)} → ${farmDateLabel(d.after?.due_date)}. Reference: ${d.after?.reference || '—'}. Notes: ${d.after?.notes || '—'}`;
  if (entry.action === 'voided') return `Reason: ${d.reason}`;
  if (entry.action === 'source_updated') return 'The linked sale or expense was updated.';
  return '';
};

export default function Debts() {
  const { user } = useAuth();
  return isAdminUser(user) ? <DebtWorkspace /> : <AccessDenied />;
}
function DebtWorkspace() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const initialModule = location.pathname.startsWith('/poultry') ? 'poultry' : location.pathname.startsWith('/goats') ? 'goats' : 'all';
  const [module, setModule] = useState(initialModule);
  const [direction, setDirection] = useState('receivable');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('open');
  const [partyFilter, setPartyFilter] = useState('all');
  const [currency, setCurrency] = useState('all');
  const [view, setView] = useState('debts');
  const [debts, setDebts] = useState([]);
  const [parties, setParties] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const selected = debts.find(d => d.id === params.get('debt'));
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ds, ps] = await Promise.all([financeClient.debts(), financeClient.parties()]);
      setDebts(ds); setParties(ps); setLoadError('');
    } catch (err) { setLoadError(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setModule(initialModule); }, [initialModule]);
  const filtered = useMemo(() => debts.filter(d => d.direction === direction && (module === 'all' || d.module === module) && (partyFilter === 'all' || d.party_id === partyFilter) && (currency === 'all' || d.currency === currency)
    && (status === 'all' || status === 'open' && ['partial', 'unpaid'].includes(d.status) || status === 'overdue' && d.overdue || d.status === status)
    && `${d.party.name} ${d.reference || ''} ${d.notes || ''}`.toLowerCase().includes(query.toLowerCase())), [debts, direction, module, partyFilter, currency, status, query]);
  const summaries = totals(filtered);
  const aging = useMemo(() => {
    const groups = new Map();
    filtered.filter(d => !['settled', 'void'].includes(d.status)).forEach(d => {
      const key = `${d.currency}:${d.aging}`;
      const g = groups.get(key) || { id: key, currency: d.currency, band: d.aging, count: 0, amount: 0n };
      g.count++; g.amount += cents(d.outstanding); groups.set(key, g);
    });
    const order = ['current', '1–30 days', '31–60 days', '61–90 days', '90+ days'];
    return [...groups.values()].sort((a, b) => a.currency.localeCompare(b.currency) || order.indexOf(a.band) - order.indexOf(b.band));
  }, [filtered]);
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const open = (kind, values = {}) => { setError(''); setNotice(''); setForm(values); setModal(kind); };
  const close = () => { if (!busy) { setModal(null); setError(''); } };
  const save = async () => {
    setBusy(true); setError('');
    try {
      if (modal === 'party') await financeClient.saveParty(form, form.id);
      if (modal === 'new') { const d = await financeClient.createDebt(form); setParams({ debt: d.id }); }
      if (modal === 'edit') await financeClient.updateDebt(selected.id, form);
      if (modal === 'payment') await financeClient.pay(selected.id, form);
      if (modal === 'reverse') await financeClient.reverse(form.payment_id, form.reason);
      if (modal === 'void') await financeClient.voidDebt(selected.id, form.reason);
      if (modal === 'import') { const d = await financeClient.importDebt(form); setParams({ debt: d.id }); }
      setModal(null); setNotice('Saved successfully.'); await load(); window.dispatchEvent(new Event('finance-updated'));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const openImport = async () => {
    open('import', { source_type: '', source_id: '', amount_paid: '', due_date: '', party_name: '', notes: '' });
    setBusy(true);
    try { setSources(await financeClient.sources()); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const newDebt = () => open('new', { party_id: '', direction, module: module === 'all' ? (livestockEnabled ? 'shared' : 'greenhouse') : module, currency: 'NGN', principal: '', amount_paid: '0', issued_date: day(), due_date: day(), reference: '', notes: '' });
  const partyOptions = [['', 'Choose customer / supplier'], ...parties.map(p => [p.id, p.name])];
  const modalTitles = { party: form.id ? 'Edit customer / supplier' : 'Add customer / supplier', new: 'Add debt / opening balance', edit: 'Update debt terms', payment: 'Record payment', reverse: 'Reverse payment', void: 'Void debt', import: 'Review and link an existing transaction' };

  return <div className="p-4 md:p-6 space-y-5">
    <PageHeader stackOnMobile title="Debt Management" subtitle="Customer balances, supplier debts and payment history across the farm." actions={<div className="flex gap-2 flex-wrap"><Button variant="outline" onClick={load} disabled={loading}><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button><Button variant="outline" onClick={openImport}>Review existing records</Button><Button onClick={newDebt}><Plus className="w-4 h-4 mr-2" />Add debt</Button></div>} />
    <ErrorBanner message={loadError} onRetry={load} />
    {notice && <p role="status" className="text-sm text-success">{notice}</p>}
    {!loading && debts.some(d => d.overdue || !['settled', 'void'].includes(d.status) && d.due_date <= new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })) && <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm flex gap-3 items-center flex-wrap"><span>{debts.filter(d => d.overdue).length} overdue debts across the farm. Due dates use Africa/Lagos time.</span><Button size="sm" variant="outline" onClick={() => { setView('debts'); setStatus('overdue'); setModule('all'); setPartyFilter('all'); setCurrency('all'); setQuery(''); }}>Review overdue</Button></div>}
    <div className="flex gap-2 flex-wrap" role="tablist" aria-label="Debt views">{[['debts', 'Debts'], ['aging', 'Aging report'], ['parties', 'Customers & suppliers']].map(([key, label]) => <Button key={key} role="tab" aria-selected={view === key} variant={view === key ? 'default' : 'outline'} onClick={() => setView(key)}>{label}</Button>)}</div>
    {view !== 'parties' && <>
      <div className="flex gap-2 flex-wrap"><Button variant={direction === 'receivable' ? 'default' : 'outline'} onClick={() => setDirection('receivable')}>Money owed to us</Button><Button variant={direction === 'payable' ? 'default' : 'outline'} onClick={() => setDirection('payable')}>Money we owe</Button></div>
      <div className="rounded-xl border bg-card p-4 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        <Input aria-label="Search debts" placeholder="Search name, reference or notes" value={query} onChange={e => setQuery(e.target.value)} />
        <Choice label="Farm section" value={module} onChange={setModule} options={moduleOptions} />
        <Choice label="Debt status" value={status} onChange={setStatus} options={ [['open', 'Outstanding debts'], ['overdue', 'Overdue'], ['unpaid', 'Unpaid'], ['partial', 'Partially paid'], ['settled', 'Settled'], ['void', 'Voided'], ['all', 'All statuses']] } />
        <Choice label="Customer or supplier" value={partyFilter} onChange={setPartyFilter} options={ [['all', 'All customers / suppliers'], ...parties.map(p => [p.id, p.name])] } />
        <Choice label="Currency" value={currency} onChange={setCurrency} options={ [['all', 'All currencies'], ...['NGN', 'USD', 'EUR', 'GBP'].map(c => [c, c])] } />
        <Button variant="outline" onClick={() => exportDebts(filtered)} disabled={loading || !filtered.length}><Download className="w-4 h-4 mr-2" />Export filtered report</Button>
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">{summaries.map(g => <div key={`${g.currency}:${g.direction}`} className="rounded-xl border bg-card p-4 space-y-2"><p className="text-sm text-muted-foreground">{g.currency} · {g.count} debts in this view</p><p className="text-xl font-bold">{formatMoney(g.outstanding, g.currency)}</p><p className="text-xs text-muted-foreground">Outstanding · Paid {formatMoney(g.paid, g.currency)}</p><p className="text-sm text-danger">Overdue {formatMoney(g.overdue, g.currency)}</p></div>)}</div>
      {view === 'debts' ? <DataTable loading={loading} error={loadError} data={filtered} columns={[
        { key: 'party', label: 'Customer / supplier', render: (_, d) => <button className="text-primary underline text-left" onClick={() => setParams({ debt: d.id })}>{d.party.name}</button> },
        { key: 'module', label: 'Section' }, { key: 'reference', label: 'Reference' },
        { key: 'principal', label: 'Original', render: (v, d) => formatMoney(v, d.currency) },
        { key: 'amount_paid', label: 'Paid', render: (v, d) => formatMoney(v, d.currency) },
        { key: 'outstanding', label: 'Outstanding', render: (v, d) => formatMoney(v, d.currency) },
        { key: 'due_date', label: 'Due date' },
        { key: 'status', label: 'Status', render: (_, d) => <span className={d.overdue ? 'text-danger font-semibold' : 'capitalize'}>{d.overdue ? `${d.status} · ${d.days_overdue} days overdue` : d.status}</span> },
      ]} /> : <DataTable loading={loading} error={loadError} data={aging} columns={[{ key: 'currency', label: 'Currency' }, { key: 'band', label: 'Days past due' }, { key: 'count', label: 'Debts' }, { key: 'amount', label: 'Outstanding', render: (v, g) => formatMoney(decimal(v), g.currency) }]} />}
      {!loading && !filtered.length && <p className="text-sm text-muted-foreground">No debts match these filters. Add an opening balance or record a sale or expense on credit.</p>}
    </>}
    {view === 'parties' && <>
      <div className="flex justify-end"><Button onClick={() => open('party', { name: '', email: '', phone: '', address: '', notes: '' })}>Add customer / supplier</Button></div>
      <DataTable loading={loading} error={loadError} data={parties} columns={[
        { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' },
        { key: 'balances', label: 'Outstanding', render: (_, p) => totals(debts.filter(d => d.party_id === p.id)).map(g => <p key={`${g.currency}:${g.direction}`} className="text-xs">{g.direction === 'receivable' ? 'Owes us' : 'We owe'} {formatMoney(g.outstanding, g.currency)}</p>) },
        { key: 'actions', label: 'Actions', render: (_, p) => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => open('party', p)}>Edit</Button><Button size="sm" variant="outline" onClick={() => exportStatement(p, debts.filter(d => d.party_id === p.id))}>Statement</Button></div> },
      ]} />
    </>}
    {selected && !modal && <Modal open title={`${selected.party.name} · ${selected.direction === 'receivable' ? 'Owed to us' : 'We owe'}`} size="xl" onClose={() => setParams({})}>
      <div className="space-y-5">
        <div className="rounded-xl bg-muted/40 p-4 space-y-2"><p className="text-2xl font-bold">{formatMoney(selected.outstanding, selected.currency)} outstanding</p><p>Original {formatMoney(selected.principal, selected.currency)} · Paid {formatMoney(selected.amount_paid, selected.currency)}</p><p className="text-sm">Issued {farmDateLabel(selected.issued_date)} · Due {farmDateLabel(selected.due_date)} · <span className={selected.overdue ? 'text-danger' : ''}>{selected.status}{selected.overdue ? ` · ${selected.days_overdue} days overdue` : ''}</span></p><p className="text-sm">{selected.module} · Reference {selected.reference || '—'}</p>{selected.notes && <p className="text-sm whitespace-pre-wrap">{selected.notes}</p>}{selected.source_type && <Link className="text-sm underline text-primary" to={sourcePath(selected)}>View linked {selected.source_type.endsWith('sale') ? 'sale' : 'expense'}</Link>}{selected.void_reason && <p className="text-danger">Voided: {selected.void_reason}</p>}</div>
        <div className="flex flex-wrap gap-2">
          {!['void', 'settled'].includes(selected.status) && <Button onClick={() => open('payment', { amount: selected.outstanding, payment_date: day(), method: 'bank', reference: '', notes: '', request_key: crypto.randomUUID() })}><Wallet className="w-4 h-4 mr-2" />Record payment</Button>}
          {selected.status !== 'void' && <Button variant="outline" onClick={() => open('edit', { due_date: selected.due_date, reference: selected.reference || '', notes: selected.notes || '' })}>Edit terms</Button>}
          <Button variant="outline" onClick={() => exportStatement(selected.party, debts.filter(d => d.party_id === selected.party_id))}>Customer / supplier statement</Button>
          {!selected.source_type && selected.status !== 'void' && <Button variant="outline" onClick={() => open('void', { reason: '' })}>Void debt</Button>}
        </div>
        <div><h3 className="font-semibold mb-3">Payment history</h3><DataTable data={selected.payments} columns={[
          { key: 'payment_date', label: 'Date', noWrap: true }, { key: 'amount', label: 'Amount', noWrap: true, render: v => formatMoney(v, selected.currency) },
          { key: 'method', label: 'Method', render: paymentMethod }, { key: 'reference', label: 'Reference' }, { key: 'created_by', label: 'Recorded by' },
          { key: 'reversed_at', label: 'Status', render: (_, p) => p.reversed_at ? <span className="text-danger">Reversed: {p.reversal_reason}</span> : <Button variant="outline" size="sm" onClick={() => open('reverse', { payment_id: p.id, reason: '' })}>Reverse</Button> },
        ]} /></div>
        <div><h3 className="font-semibold mb-3">Audit trail</h3><div className="max-h-60 overflow-y-auto space-y-3">{selected.events.map(e => <div key={e.id} className="border-b pb-2 text-xs"><p className="font-medium">{e.action.replaceAll('_', ' ')} · {e.actor} · {farmDateTimeLabel(e.created_at)}</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{auditDetail(e, selected.currency)}</p></div>)}</div></div>
      </div>
    </Modal>}
    <Modal formValue={form} isEditing={modal==='edit'||(modal==='party'&&Boolean(form.id))} open={Boolean(modal)} onClose={close} title={modalTitles[modal] || ''} size="lg">
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
        {modal === 'party' && <>
          <Field label="Name" required value={form.name} onChange={v => set('name', v)} maxLength={200} />
          <div className="grid sm:grid-cols-2 gap-3"><Field label="Email" type="email" value={form.email} onChange={v => set('email', v)} /><Field label="Phone" value={form.phone} onChange={v => set('phone', v)} /></div>
          <Field label="Address" value={form.address} onChange={v => set('address', v)} />
        </>}
        {modal === 'new' && <>
          <p className="text-sm text-muted-foreground">For standalone debts and opening balances. To track an existing sale or expense, use “Review existing records” to avoid creating a duplicate debt.</p>
          <FormField label="Customer / supplier" required><Choice label="Customer or supplier" value={form.party_id} onChange={v => set('party_id', v)} options={partyOptions} /></FormField>
          {!parties.length && <Button type="button" variant="outline" onClick={() => open('party', { name: '', email: '', phone: '', address: '', notes: '' })}>Add your first customer / supplier</Button>}
          <div className="grid sm:grid-cols-2 gap-3"><FormField label="Direction"><Choice label="Debt direction" value={form.direction} onChange={v => set('direction', v)} options={ [['receivable', 'Money owed to us'], ['payable', 'Money we owe']] } /></FormField><FormField label="Farm section"><Choice label="Debt farm section" value={form.module} onChange={v => set('module', v)} options={moduleOptions.slice(1)} /></FormField></div>
          <div className="grid sm:grid-cols-2 gap-3"><FormField label="Currency"><Choice label="Debt currency" value={form.currency} onChange={v => set('currency', v)} options={['NGN', 'USD', 'EUR', 'GBP'].map(c => [c, c])} /></FormField><Field label="Original amount" type="number" min="0.01" step="0.01" required value={form.principal} onChange={v => set('principal', v)} /></div>
          <Field label="Amount already paid" type="number" min="0" step="0.01" required value={form.amount_paid} onChange={v => set('amount_paid', v)} />
          <Field label="Issue / opening date" type="date" max={day()} required value={form.issued_date} onChange={v => set('issued_date', v)} />
        </>}
        {modal === 'import' && <>
          <p className="text-sm text-muted-foreground">Select a historical sale or expense, confirm the customer / supplier and enter the actual amount paid. Original revenue and expense totals stay the same. Partial and unknown statuses need review.</p>
          <FormField label="Existing transaction" required><Choice label="Existing transaction" value={form.source_type && `${form.source_type}:${form.source_id}`} options={ [['', 'Choose a transaction'], ...sources.map(s => [`${s.type}:${s.id}`, `${s.date ? farmDateLabel(s.date) : 'Undated'} · ${s.module} ${s.direction === 'receivable' ? 'sale' : 'expense'} · ${s.party_name || 'Unnamed'} · NGN ${s.amount} · ${s.payment_status} · ${s.id.slice(0, 8)}`])] } onChange={v => {
            const source = sources.find(s => `${s.type}:${s.id}` === v);
            if (source) setForm(f => ({ ...f, source_type: source.type, source_id: source.id, party_name: source.party_name, amount_paid: source.amount_paid ?? (source.payment_status === 'paid' ? String(source.amount) : source.payment_status === 'pending' ? '0' : ''), due_date: source.due_date || day() }));
          }} /></FormField>
          <Field label="Customer / supplier name" required value={form.party_name} onChange={v => set('party_name', v)} />
          <Field label="Actual amount already paid (NGN)" required type="number" min="0" step="0.01" value={form.amount_paid} onChange={v => set('amount_paid', v)} />
        </>}
        {['new', 'edit', 'import'].includes(modal) && <Field label="Due date" type="date" required value={form.due_date} onChange={v => set('due_date', v)} />}
        {['new', 'edit', 'payment'].includes(modal) && <Field label="Reference" value={form.reference} onChange={v => set('reference', v)} />}
        {modal === 'payment' && <>
          <p className="text-sm text-muted-foreground">Outstanding {formatMoney(selected?.outstanding, selected?.currency)}. This records a {selected?.direction === 'receivable' ? 'payment received' : 'payment made'} in the debt’s currency.</p>
          <Field label="Payment amount" type="number" min="0.01" step="0.01" max={selected?.outstanding} required value={form.amount} onChange={v => set('amount', v)} />
          <Field label="Payment date" type="date" min={selected?.issued_date} max={day()} required value={form.payment_date} onChange={v => set('payment_date', v)} />
          <FormField label="Payment method"><Choice label="Payment method" value={form.method} onChange={v => set('method', v)} options={ [['bank', 'Bank transfer'], ['cash', 'Cash'], ['other', 'Other']] } /></FormField>
        </>}
        {['reverse', 'void'].includes(modal) && <>
          <p className="text-sm text-muted-foreground">{modal === 'reverse' ? 'This restores the outstanding balance and retains the original payment in the audit history.' : 'Only debts with no active payments can be voided. The record stays in the audit history.'}</p>
          <Field label="Reason" required minLength={3} value={form.reason} onChange={v => set('reason', v)} />
        </>}
        {!['reverse', 'void'].includes(modal) && <FormField label="Notes"><Textarea value={form.notes || ''} onChange={e => set('notes', e.target.value)} maxLength={2000} /></FormField>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || modal === 'import' && !form.source_id}>{busy ? 'Saving…' : modal === 'reverse' ? 'Reverse payment' : modal === 'void' ? 'Void debt' : 'Save'}</Button></div>
      </form>
    </Modal>
  </div>;
}
