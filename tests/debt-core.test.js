import test from 'node:test';
import assert from 'node:assert/strict';
import { money, presentDebt, validateTerms, dateOnly } from '../server/finance/core.js';
import { totals, formatMoney } from '../src/components/finance/reports.js';

const debt = (payments = []) => ({ principal: money('100.30'), issued_date: '2026-01-01', due_date: '2026-01-31', currency: 'NGN', direction: 'receivable', payments });
test('decimal balances, reversals and overdue boundary are exact', () => {
  const d = debt([{ amount: money('0.10') }, { amount: money('0.20') }, { amount: money('40'), reversed_at: new Date() }]);
  const current = presentDebt(d, '2026-01-31');
  assert.equal(current.amount_paid, '0.30'); assert.equal(current.outstanding, '100.00'); assert.equal(current.overdue, false);
  const late = presentDebt(d, '2026-03-03');
  assert.equal(late.days_overdue, 31); assert.equal(late.aging, '31–60 days'); assert.equal(late.status, 'partial');
});
test('settled and void debts are never overdue', () => {
  assert.equal(presentDebt(debt([{ amount: money('100.30') }]), '2026-12-01').overdue, false);
  const d = presentDebt({ ...debt(), voided_at: new Date() }, '2026-12-01');
  assert.equal(d.status, 'void'); assert.equal(d.outstanding, '0.00'); assert.equal(d.overdue, false);
});
test('invalid money, impossible dates and inconsistent payment terms are rejected', () => {
  for (const value of ['NaN', '-1', '1.001', '1e2', '', '10000000000000000']) assert.throws(() => money(value));
  for (const date of ['2026-02-30', '2026-13-01', '2026-2-01', '']) assert.throws(() => dateOnly(date));
  assert.throws(() => validateTerms({ principal: money('100'), paid: money('100'), status: 'partial', issued_date: '2026-01-01', due_date: '2026-01-02' }));
});
test('report totals keep currencies and directions separate without float rounding', () => {
  const make = (currency, direction, outstanding) => ({ status: 'unpaid', principal: outstanding, amount_paid: '0.00', outstanding, currency, direction, overdue: true });
  const result = totals([make('NGN', 'receivable', '0.10'), make('NGN', 'receivable', '0.20'), make('NGN', 'payable', '2.00'), make('USD', 'receivable', '3.00')]);
  assert.equal(result.length, 3); assert.equal(result[0].outstanding, '0.30'); assert.equal(formatMoney('1234.50'), 'NGN 1,234.50');
});
