// Run only against an isolated PostgreSQL database:
// DEBT_TEST_DATABASE_URL=postgresql://... node --test tests/debt-integration.test.js
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { livestockEnabled } from '../src/lib/farmAvailability.js';
import { runDebtReminders } from '../server/finance/reminders.js';

const url = process.env.DEBT_TEST_DATABASE_URL;
if (!url) throw new Error('DEBT_TEST_DATABASE_URL is required; use an isolated test database');
const db = new PrismaClient({ datasourceUrl: url });
const port = 55440;
const secret = 'isolated-debt-integration-test';
let server, adminToken, managerToken, log = '';
const request = async (path, method = 'GET', body, token = adminToken) => {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body == null ? undefined : JSON.stringify(body) });
  const data = await response.json();
  return { status: response.status, data };
};
const ok = async (...args) => { const r = await request(...args); assert.ok(r.status >= 200 && r.status < 300, JSON.stringify(r)); return r.data; };
const issue = '2026-01-01', due = '2026-01-31';
const sale = { date: issue, buyer: 'Test customer', kg_sold: 10, price_per_kg: 100, payment_status: 'partial', amount_paid: '400', due_date: due };
const allDebts = () => ok('/api/finance/debts');
const linkedDebt = async (type, id) => (await allDebts()).find(d => d.source_key === `${type}:${id}`);
const payment = amount => ({ amount, payment_date: '2026-02-01', method: 'bank', request_key: randomUUID(), reference: 'Bank receipt' });

before(async () => {
  await db.$connect();
  const admin = await db.user.create({ data: { id: randomUUID(), email: `debt-admin-${randomUUID()}@example.com`, password_hash: 'unused', role: 'admin' } });
  const manager = await db.user.create({ data: { id: randomUUID(), email: `debt-manager-${randomUUID()}@example.com`, password_hash: 'unused', role: 'farm_manager' } });
  adminToken = jwt.sign({ sub: admin.id }, secret); managerToken = jwt.sign({ sub: manager.id }, secret);
  server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, DATABASE_URL: url, JWT_SECRET: secret, PORT: String(port), EVENT_REMINDER_ENABLED: 'false', DEBT_REMINDER_ENABLED: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', chunk => { log += chunk; }); server.stderr.on('data', chunk => { log += chunk; });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode != null) throw new Error(log);
    try { await request('/api/auth/me'); return; } catch { await delay(100); }
  }
  throw new Error(`Test API did not start: ${log}`);
});
after(async () => { server?.kill(); await db.$disconnect(); });

test('debt endpoints and credit transactions require an admin; existing paid operations remain available', async () => {
  for (const path of ['/api/finance/debts', '/api/finance/parties', '/api/finance/sources', '/api/finance/reminders']) {
    assert.equal((await request(path, 'GET', undefined, managerToken)).status, 403);
    assert.equal((await request(path, 'GET', undefined, '')).status, 401);
  }
  assert.equal((await request('/api/entities/SalesRecord', 'POST', sale, managerToken)).status, 403);
  const paid = await ok('/api/entities/SalesRecord', 'POST', { ...sale, payment_status: 'paid' }, managerToken);
  await ok(`/api/entities/SalesRecord/${paid.id}`, 'DELETE', undefined, managerToken);
});
test('greenhouse credit sale creates one debt; payments synchronize status without changing revenue', async () => {
  const source = await ok('/api/entities/SalesRecord', 'POST', sale);
  let debt = await linkedDebt('greenhouse_sale', source.id);
  assert.equal(debt.principal, '1000'); assert.equal(debt.outstanding, '600.00'); assert.equal(debt.payments.length, 1); assert.equal(debt.overdue, true);
  const p = payment('200');
  debt = await ok(`/api/finance/debts/${debt.id}/payments`, 'POST', p);
  assert.equal(debt.outstanding, '400.00');
  await ok(`/api/finance/debts/${debt.id}/payments`, 'POST', p);
  const stored = await db.entityRecord.findUnique({ where: { id: source.id } });
  assert.equal(stored.data.revenue, 1000); assert.equal(stored.data.amount_paid, 600); assert.equal(stored.data.payment_status, 'partial');
  assert.equal((await linkedDebt('greenhouse_sale', source.id)).payments.length, 2);
  await ok(`/api/finance/debts/${debt.id}/payments`, 'POST', payment('400'));
  assert.equal((await db.entityRecord.findUnique({ where: { id: source.id } })).data.payment_status, 'paid');
  const paid = (await linkedDebt('greenhouse_sale', source.id)).payments.at(-1);
  await ok(`/api/finance/payments/${paid.id}/reverse`, 'POST', { reason: 'Bank transfer was returned' });
  debt = await linkedDebt('greenhouse_sale', source.id);
  assert.equal(debt.outstanding, '400.00'); assert.equal(debt.status, 'partial');
  assert.ok(debt.events.some(e => e.action === 'payment_reversed'));
  assert.equal((await request(`/api/finance/payments/${paid.id}/reverse`, 'POST', { reason: 'Repeat reversal' })).status, 409);
  assert.equal((await request(`/api/entities/SalesRecord/${source.id}`, 'PATCH', { price_per_kg: 200 })).status, 409);
  assert.equal((await request(`/api/entities/SalesRecord/${source.id}`, 'DELETE')).status, 409);
  assert.equal((await request('/api/entities/SalesRecord/bulk-delete', 'POST', { ids: [source.id] })).status, 409);
  await ok(`/api/entities/SalesRecord/${source.id}`, 'PATCH', { notes: 'A safe note edit' });
  assert.equal((await linkedDebt('greenhouse_sale', source.id)).outstanding, '400.00');
});
test('concurrent payments cannot overpay and duplicate request keys cannot double post', async () => {
  const source = await ok('/api/entities/SalesRecord', 'POST', { ...sale, buyer: 'Concurrency buyer', payment_status: 'pending', amount_paid: 0 });
  const debt = await linkedDebt('greenhouse_sale', source.id);
  const results = await Promise.all([request(`/api/finance/debts/${debt.id}/payments`, 'POST', payment('700')), request(`/api/finance/debts/${debt.id}/payments`, 'POST', payment('700'))]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  const p = payment('100');
  await Promise.all([ok(`/api/finance/debts/${debt.id}/payments`, 'POST', p), ok(`/api/finance/debts/${debt.id}/payments`, 'POST', p)]);
  assert.equal((await linkedDebt('greenhouse_sale', source.id)).outstanding, '200.00');
});
test('active farm transactions synchronize and paused farm endpoints are unavailable', async () => {
  const goat = await db.goat.create({ data: { tag_number: `test-${randomUUID()}`, breed: 'Test', sex: 'female' } });
  const cases = [
    ['greenhouse_expense', '/api/entities/ExpenseRecord', { date: issue, category: 'equipment', amount: 1000, payment_method: 'bank', supplier: 'Supplier A' }],
    ['poultry_sale', '/api/poultry/sales', { sale_date: issue, sale_type: 'eggs', quantity: 10, unit_price: 100, total_amount: 1000, buyer: 'Egg buyer' }],
    ['poultry_expense', '/api/poultry/expenses', { expense_date: issue, category: 'feed', amount: 1000, payment_method: 'bank', supplier: 'Feed supplier' }],
    ['goats_sale', '/api/goats/sales', { goat_id: goat.id, sale_date: issue, amount: 1000, buyer: 'Goat buyer' }],
    ['goats_expense', '/api/goats/expenses', { expense_date: issue, category: 'feed', amount: 1000, payment_method: 'cash', supplier: 'Goat supplier' }],
  ];
  for (const [type, path, data] of cases) {
    if (!livestockEnabled && !type.startsWith('greenhouse_')) {
      assert.equal((await request(path, 'POST', data)).status, 404);
      assert.equal((await request(path)).status, 404);
      continue;
    }
    const source = await ok(path, 'POST', { ...data, payment_status: 'pending', amount_paid: 0, due_date: due });
    const debt = await linkedDebt(type, source.id);
    assert.equal(debt.direction, type.endsWith('expense') ? 'payable' : 'receivable'); assert.equal(debt.outstanding, '1000.00');
    await ok(`/api/finance/debts/${debt.id}/payments`, 'POST', payment('1000'));
    const row = await ok(`${path}/${source.id}`);
    assert.equal(row.payment_status, 'paid'); assert.equal(row.amount_paid, 1000);
    await ok(`/api/finance/debts/${debt.id}`, 'PATCH', { due_date: '2026-03-01', notes: 'Agreed extension', reference: 'INV-001' });
    assert.equal((await ok(`${path}/${source.id}`)).due_date, '2026-03-01');
  }
});
test('paused debts stay stored and cannot be imported, paid or reversed', { skip: livestockEnabled }, async () => {
  const party = await ok('/api/finance/parties', 'POST', { name: 'Livestock fixture' });
  const fields = { party_id: party.id, module: 'goats', direction: 'payable', currency: 'NGN', principal: '100', issued_date: issue, due_date: due };
  assert.equal((await request('/api/finance/debts', 'POST', fields)).status, 400);
  const debt = await db.debt.create({ data: { ...fields, created_by: 'fixture' } });
  const existing = await db.debtPayment.create({ data: { ...payment('10'), debt_id: debt.id, created_by: 'fixture' } });
  for (const path of ['/api/finance/debts', '/api/finance/reminders']) {
    assert.ok((await ok(path)).every(row => row.id !== debt.id));
  }
  assert.equal((await request('/api/finance/import', 'POST', { source_type: 'poultry_sale', source_id: 'fixture', amount_paid: '0', due_date: due })).status, 400);
  assert.equal((await request(`/api/finance/debts/${debt.id}/payments`, 'POST', payment('5'))).status, 404);
  assert.equal((await request(`/api/finance/payments/${existing.id}/reverse`, 'POST', { reason: 'Fixture reversal' })).status, 404);
  assert.equal((await db.debtPayment.findUniqueOrThrow({ where: { id: existing.id } })).reversed_at, null);
});

test('invalid credit creation rolls back source and debt together; paid records stay unlinked', async () => {
  const before = await db.entityRecord.count({ where: { entity: 'SalesRecord' } });
  assert.equal((await request('/api/entities/SalesRecord', 'POST', { ...sale, buyer: '' })).status, 400);
  assert.equal(await db.entityRecord.count({ where: { entity: 'SalesRecord' } }), before);
  const source = await ok('/api/entities/SalesRecord', 'POST', { ...sale, payment_status: 'paid' });
  assert.equal(await linkedDebt('greenhouse_sale', source.id), undefined);
  await ok(`/api/entities/SalesRecord/${source.id}`, 'DELETE');
});
test('legacy partial imports require an explicit paid amount, keep original totals, and cannot duplicate', async () => {
  const id = randomUUID();
  await db.entityRecord.create({ data: { id, entity: 'SalesRecord', data: { id, date: issue, buyer: 'Historical customer', kg_sold: 10, price_per_kg: 100, revenue: 1000, payment_status: 'partial' } } });
  const candidate = (await ok('/api/finance/sources')).find(s => s.id === id);
  assert.equal(candidate.payment_status, 'partial');
  assert.equal((await request('/api/finance/import', 'POST', { source_type: 'greenhouse_sale', source_id: id, due_date: due })).status, 400);
  const payload = { source_type: 'greenhouse_sale', source_id: id, amount_paid: '350.25', due_date: due, party_name: 'Historical customer' };
  const debt = await ok('/api/finance/import', 'POST', payload);
  assert.equal(debt.outstanding, '649.75'); assert.equal((await db.entityRecord.findUnique({ where: { id } })).data.revenue, 1000);
  assert.equal((await request('/api/finance/import', 'POST', payload)).status, 409);
});
test('manual foreign currency debts, party details, corrections, statements data and voiding', async () => {
  const party = await ok('/api/finance/parties', 'POST', { name: 'Manual supplier', email: 'supplier@example.com', phone: '+2340000000' });
  const d = await ok('/api/finance/debts', 'POST', { party_id: party.id, direction: 'payable', module: 'shared', currency: 'USD', principal: '100.30', amount_paid: '0.30', issued_date: issue, due_date: due });
  assert.equal(d.outstanding, '100.00');
  assert.equal((await request(`/api/finance/debts/${d.id}/void`, 'POST', { reason: 'Wrong opening balance' })).status, 400);
  await ok(`/api/finance/payments/${d.payments[0].id}/reverse`, 'POST', { reason: 'Wrong opening payment' });
  const result = await ok(`/api/finance/debts/${d.id}/void`, 'POST', { reason: 'Wrong opening balance' });
  assert.equal(result.outstanding, '0.00'); assert.equal(result.status, 'void'); assert.ok(result.events.length >= 3);
});
test('admin reminders include supplier and customer debts, exclude settled/void, and deduplicate email', async () => {
  const reminders = await ok('/api/finance/reminders');
  assert.ok(reminders.some(d => d.direction === 'receivable')); assert.ok(reminders.every(d => !['settled', 'void'].includes(d.status)));
  const messages = [], transport = { sendMail: async msg => messages.push(msg) };
  await runDebtReminders(db, transport, 'test@example.com');
  const count = messages.length;
  assert.ok(count > 0); const admins = new Set((await db.user.findMany({ where: { role: 'admin' } })).map(u => u.email)); assert.ok(messages.every(m => admins.has(m.to)));
  await runDebtReminders(db, transport, 'test@example.com'); assert.equal(messages.length, count);
});

test('combined harvest credit sales allocate initial payments and roll back protected edits atomically', async () => {
  const buyer = `Harvest buyer ${randomUUID()}`;
  const harvest = { greenhouse_id: 'test-greenhouse', crop_type: 'Pepper', buyer, date: issue, kg_harvested: 20,
    grade_lines: [{ key: 'grade_a', label: 'Grade A', harvested_kg: 10, sold_kg: 10, price_per_kg: 100 }, { key: 'grade_b', label: 'Grade B', harvested_kg: 10, sold_kg: 10, price_per_kg: 50 }],
    payment_status: 'partial', amount_paid: '300.01', due_date: due, payment_method: 'cash' };
  const created = await ok('/api/entities/HarvestRecord', 'POST', harvest);
  const debts = (await allDebts()).filter(d => d.party.name === buyer);
  assert.equal(debts.length, 2);
  assert.equal(debts.reduce((sum, d) => sum + Math.round(Number(d.outstanding) * 100), 0), 119999);
  assert.equal(debts.reduce((sum, d) => sum + Math.round(Number(d.amount_paid) * 100), 0), 30001);
  assert.ok(debts.every(d => d.payments[0].method === 'cash'));
  const changed = { ...harvest, notes: 'Must not partially save', grade_lines: [{ ...harvest.grade_lines[0], price_per_kg: 200 }, harvest.grade_lines[1]] };
  assert.equal((await request(`/api/entities/HarvestRecord/${created.id}`, 'PATCH', changed)).status, 409);
  assert.equal((await db.entityRecord.findUnique({ where: { id: created.id } })).data.notes, undefined);
  assert.equal((await request(`/api/entities/HarvestRecord/${created.id}`, 'DELETE')).status, 409);
  assert.ok(await db.entityRecord.findUnique({ where: { id: created.id } }));
  const failedCount = await db.entityRecord.count({ where: { entity: 'HarvestRecord' } });
  assert.equal((await request('/api/entities/HarvestRecord', 'POST', { ...harvest, buyer: '' })).status, 400);
  assert.equal(await db.entityRecord.count({ where: { entity: 'HarvestRecord' } }), failedCount);
});

test('paid harvest operations still work for farm managers, including atomic grade deletion', async () => {
  const harvest = { greenhouse_id: 'test-greenhouse', crop_type: 'Pepper', date: issue, kg_harvested: 10,
    grade_lines: [{ key: 'grade_a', label: 'Grade A', harvested_kg: 10, sold_kg: 10, price_per_kg: 100 }], payment_status: 'paid' };
  const created = await ok('/api/entities/HarvestRecord', 'POST', harvest, managerToken);
  const sales = await db.entityRecord.findMany({ where: { entity: 'SalesRecord', data: { path: ['harvest_record_id'], equals: created.id } } });
  assert.equal(sales.length, 1);
  await ok(`/api/entities/HarvestRecord/${created.id}`, 'DELETE', undefined, managerToken);
  assert.equal(await db.entityRecord.findUnique({ where: { id: sales[0].id } }), null);
});
