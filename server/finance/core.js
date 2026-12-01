import { farmToday } from "../../src/lib/farmDate.js";
import { Prisma } from '@prisma/client';

export const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
export const today = farmToday;
export const dateOnly = (value, label = 'Date') => {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(Date.parse(text)) || new Date(text).toISOString().slice(0, 10) !== text) fail(`${label} must be a valid date`);
  return text;
};
export const money = (value, allowZero = false) => {
  const text = String(value ?? '');
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(text)) fail('Enter an amount with no more than two decimal places');
  const amount = new Prisma.Decimal(text);
  if (allowZero ? amount.lt(0) : amount.lte(0)) fail('Amount must be greater than zero');
  return amount;
};
export const balance = (debt) => {
  const paid = (debt.payments || []).filter(p => !p.reversed_at).reduce((sum, p) => sum.plus(p.amount), new Prisma.Decimal(0));
  return { paid, remaining: new Prisma.Decimal(debt.principal).minus(paid) };
};
export const presentDebt = (debt, asOf = today()) => {
  const { paid, remaining } = balance(debt);
  const days = Math.max(0, Math.round((Date.parse(asOf) - Date.parse(debt.due_date)) / 86400000));
  return { ...debt, principal: String(debt.principal), payments: (debt.payments || []).map(p => ({ ...p, amount: String(p.amount) })),
    amount_paid: paid.toFixed(2), outstanding: debt.voided_at ? '0.00' : remaining.toFixed(2),
    status: debt.voided_at ? 'void' : remaining.eq(0) ? 'settled' : paid.gt(0) ? 'partial' : 'unpaid',
    overdue: !debt.voided_at && remaining.gt(0) && days > 0, days_overdue: !debt.voided_at && remaining.gt(0) ? days : 0,
    aging: days === 0 ? 'current' : days <= 30 ? '1–30 days' : days <= 60 ? '31–60 days' : days <= 90 ? '61–90 days' : '90+ days' };
};
export const validateTerms = ({ principal, paid, status, due_date, issued_date }) => {
  if (!['paid', 'pending', 'partial'].includes(status)) fail('Invalid payment status');
  if (paid.gt(principal)) fail('Payment exceeds the transaction amount');
  if (status === 'paid' && !paid.eq(principal)) fail('Paid transactions must be fully paid');
  if (status === 'pending' && !paid.eq(0)) fail('Pending transactions must have zero paid');
  if (status === 'partial' && (!paid.gt(0) || !paid.lt(principal))) fail('Partial payments must be greater than zero and less than the total');
  if (status !== 'paid') {
    dateOnly(due_date, 'Due date');
    if (due_date < issued_date) fail('Due date cannot be before the transaction date');
  }
};
export const includeDebt = { party: true, payments: { orderBy: { created_at: 'asc' } }, events: { orderBy: { created_at: 'desc' } } };
// All finance mutations acquire the same transaction lock before reading. This also
// serializes source edits, imports, payments and reversals across API instances.
export const financeTransaction = (prisma, work) => prisma.$transaction(async tx => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(741932601)`;
  return work(tx);
}, { maxWait: 15000, timeout: 20000 });
export const event = (tx, debtId, action, actor, details) => tx.debtEvent.create({ data: { debt_id: debtId, action, actor, details } });
export const actorName = user => user.email || user.id;
