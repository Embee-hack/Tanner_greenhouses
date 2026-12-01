import { farmDateLabel } from '@/lib/farmDate.js';
import { Link } from 'react-router-dom';
import FormField from '@/components/shared/FormField';
import { Input } from '@/components/ui/input';

export const paymentDefaults = { payment_status: 'paid', amount_paid: '0', due_date: '', supplier: '' };
export const paymentFields = source => ({ payment_status: source.payment_status || 'paid', amount_paid: source.amount_paid ?? '0', due_date: source.due_date || '', supplier: source.supplier || '', payment_method: source.payment_method || 'bank' });
const selectClass = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';
export default function PaymentTerms({ form, setForm, expense = false, editing = false, record }) {
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  if (editing) return <div className="rounded-xl border border-border p-4 space-y-2">
    <p className="text-sm font-semibold">Payment terms · NGN</p>
    <p className="text-sm capitalize">{form.payment_status || 'Payment history requires review'}{form.due_date ? ` · Due ${farmDateLabel(form.due_date)}` : ''}</p>
    <p className="text-xs text-muted-foreground">{record?.amount_paid == null ? 'The amount already paid needs review.' : `Amount paid: NGN ${Number(record.amount_paid).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`} Manage payments and due dates on the <Link className="text-primary underline" to="/Debts">Debts page</Link>. Use “Review existing records” to link an older transaction.</p>
  </div>;
  return <div className="rounded-xl border border-border p-4 space-y-3">
    <p className="text-sm font-semibold">Payment terms · NGN</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {expense && <FormField label="Supplier" required={form.payment_status !== "paid"}><Input aria-label="Supplier" value={form.supplier || ''} onChange={e => set('supplier', e.target.value)} placeholder="Required for purchases on credit" /></FormField>}
      <FormField label="Payment status"><select aria-label="Payment status" className={selectClass} value={form.payment_status || 'paid'} onChange={e => setForm(current => ({ ...current, payment_status: e.target.value, amount_paid: e.target.value === 'pending' ? '0' : current.amount_paid }))}>
        <option value="paid">Fully paid</option><option value="pending">Unpaid / on credit</option><option value="partial">Partially paid</option>
      </select></FormField>
      {form.payment_status === 'partial' && <FormField label="Amount already paid (NGN)" required><Input aria-label="Amount already paid (NGN)" type="number" min="0.01" step="0.01" value={form.amount_paid ?? ''} onChange={e => set('amount_paid', e.target.value)} /></FormField>}
      {form.payment_status && form.payment_status !== 'paid' && <FormField label="Due date" required><Input aria-label="Due date" type="date" value={form.due_date || ''} onChange={e => set('due_date', e.target.value)} /></FormField>}
      {!expense && form.payment_status === 'partial' && <FormField label="Initial payment method"><select aria-label="Initial payment method" className={selectClass} value={form.payment_method || 'bank'} onChange={e => set('payment_method', e.target.value)}><option value="bank">Bank transfer</option><option value="cash">Cash</option></select></FormField>}
    </div>
    <p className="text-xs text-muted-foreground">Credit transactions create a debt automatically. {editing ? 'Linked amounts and payment history are managed on the Debts page.' : 'Record later payments on the Debts page.'} <Link className="text-primary underline" to="/Debts">Open Debts</Link></p>
  </div>;
}
