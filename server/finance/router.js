import { activeFinanceKeys } from '../../src/lib/farmAvailability.js';
import { Router } from 'express';
import { z } from 'zod';
import { actorName, balance, dateOnly, event, fail, financeTransaction, includeDebt, money, presentDebt, today } from './core.js';
import { createLinkedDebt, findParty, readSource, removeFinancialSources, sources, syncSource, writeFinancialSource, writeHarvest, removeHarvests } from './sources.js';

const activeSources = Object.entries(sources).filter(([, source]) => activeFinanceKeys.includes(source.module));
const text = z.string().trim().max(2000).optional().nullable();
const partySchema = z.object({ name: z.string().trim().min(1).max(200), email: z.union([z.string().trim().email(), z.literal('')]).optional().nullable(), phone: z.string().max(80).optional().nullable(), address: text, notes: text });
const debtSchema = z.object({ party_id: z.string().min(1), direction: z.enum(['receivable', 'payable']), module: z.enum(activeFinanceKeys), currency: z.enum(['NGN', 'USD', 'EUR', 'GBP']), principal: z.union([z.string(), z.number()]), amount_paid: z.union([z.string(), z.number()]).optional(), issued_date: z.string(), due_date: z.string(), reference: text, notes: text });
const paymentSchema = z.object({ amount: z.union([z.string(), z.number()]), payment_date: z.string(), method: z.enum(['cash', 'bank', 'other']), reference: text, notes: text, request_key: z.string().min(8).max(100) });
const parse = (schema, body) => {
  const result = schema.safeParse(body);
  if (!result.success) fail(result.error.issues[0].message);
  return result.data;
};
const handle = fn => async (req, res, next) => {
  try { await fn(req, res); } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    if (error.code === 'P2002') return res.status(409).json({ error: 'This record already exists. Refresh before retrying.' });
    if (error.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
    next(error);
  }
};
const getDebt = async (tx, id) => await tx.debt.findUnique({ where: { id, module: { in: activeFinanceKeys } }, include: includeDebt }) || fail('Debt not found', 404);

export const createFinanceRouter = ({ prisma, requireAuth, requireAdmin, logActivitySafe, broadcastEntityEvent }) => {
  const router = Router();
  router.use((req, res, next) => {
    const financeWrite = /^\/(?:entities\/(?:SalesRecord|ExpenseRecord|HarvestRecord)|(?:poultry|goats)\/(?:sales|expenses))(?:\/|$)/.test(req.path) && ['POST', 'PATCH', 'DELETE'].includes(req.method);
    if (req.path.startsWith('/finance') || financeWrite) return requireAuth(req, res, next);
    next();
  });
  // Handle existing source URLs before the legacy CRUD routes. The same lock and
  // transaction covers the source row, debt, initial payment and audit event.
  router.use((req, res, next) => {
    const match = req.path.match(/^\/(?:entities\/(SalesRecord|ExpenseRecord|HarvestRecord)|(poultry|goats)\/(sales|expenses))(?:\/([^/]+))?$/);
    if (!match || !['POST', 'PATCH', 'DELETE'].includes(req.method)) return next();
    const type = match[1] ? (match[1] === 'HarvestRecord' ? 'harvest' : match[1] === 'SalesRecord' ? 'greenhouse_sale' : 'greenhouse_expense') : `${match[2]}_${match[3] === 'sales' ? 'sale' : 'expense'}`;
    const id = match[4];
    if ((req.method === 'POST' && id && id !== 'bulk-delete') || (req.method !== 'POST' && !id)) return next();
    handle(async () => {
      const deleting = req.method === 'DELETE' || id === 'bulk-delete';
      const result = await financeTransaction(prisma, async tx => {
        if (deleting) {
          const ids = id === 'bulk-delete' ? parse(z.object({ ids: z.array(z.string().min(1)).min(1).max(1000) }), req.body).ids : [id];
          const removed = type === 'harvest' ? await removeHarvests(tx, ids) : await removeFinancialSources(tx, type, ids);
          return { ok: true, count: removed.count, ids };
        }
        return (type === 'harvest' ? writeHarvest : writeFinancialSource)(tx, { type, id, body: req.body, user: req.user, create: req.method === 'POST' });
      });
      const entity = type === 'harvest' ? 'HarvestRecord' : sources[type].entity || type;
      await logActivitySafe?.({ action: deleting ? 'delete' : req.method === 'POST' ? 'create' : 'update', entity, entityId: result.id || id, actor: req.user, summary: `${deleting ? 'Deleted' : 'Saved'} ${type.replaceAll('_', ' ')}` });
      if (type === 'harvest' || sources[type].entity) {
        if (deleting) result.ids.forEach(key => broadcastEntityEvent?.({ entity, type: 'delete', id: key, data: { id: key } }));
        else broadcastEntityEvent?.({ entity, type: req.method === 'POST' ? 'create' : 'update', id: result.id, data: result });
      }
      // Existing serializers expect date-only transaction dates.
      const c = sources[type] || { date: 'date' };
      if (result[c.date] instanceof Date) result[c.date] = result[c.date].toISOString().slice(0, 10);
      res.status(req.method === 'POST' && !deleting ? 201 : 200).json(result);
    })(req, res, next);
  });
  router.use('/finance', requireAdmin);
  router.get('/finance/parties', handle(async (_req, res) => res.json(await prisma.financeParty.findMany({ orderBy: { name: 'asc' } }))));
  router.post('/finance/parties', handle(async (req, res) => {
    const data = parse(partySchema, req.body);
    const party = await financeTransaction(prisma, async tx => {
      const row = await findParty(tx, data.name);
      return tx.financeParty.update({ where: { id: row.id }, data });
    });
    await logActivitySafe?.({ action: 'update', entity: 'FinanceParty', entityId: party.id, actor: req.user, summary: `Saved customer/supplier ${party.name}` });
    res.status(201).json(party);
  }));
  router.patch('/finance/parties/:id', handle(async (req, res) => {
    const data = parse(partySchema, req.body);
    const party = await financeTransaction(prisma, tx => tx.financeParty.update({ where: { id: req.params.id }, data: { ...data, name_key: data.name.toLowerCase().replace(/\s+/g, ' ') } }));
    await logActivitySafe?.({ action: 'update', entity: 'FinanceParty', entityId: party.id, actor: req.user, summary: `Updated customer/supplier ${party.name}` });
    res.json(party);
  }));
  router.get('/finance/debts', handle(async (_req, res) => {
    const rows = await prisma.debt.findMany({ where: { module: { in: activeFinanceKeys } }, include: includeDebt, orderBy: [{ due_date: 'asc' }, { created_at: 'desc' }] });
    res.json(rows.map(row => presentDebt(row)));
  }));
  router.get('/finance/reminders', handle(async (_req, res) => {
    const limit = new Date(`${today()}T00:00:00Z`); limit.setUTCDate(limit.getUTCDate() + 7);
    const rows = await prisma.debt.findMany({ where: { module: { in: activeFinanceKeys }, voided_at: null, due_date: { lte: limit.toISOString().slice(0, 10) } }, include: includeDebt, orderBy: { due_date: 'asc' } });
    res.json(rows.map(row => presentDebt(row)).filter(d => d.status !== 'settled'));
  }));
  router.post('/finance/debts', handle(async (req, res) => {
    const data = parse(debtSchema, req.body), actor = actorName(req.user);
    const principal = money(data.principal), paid = money(data.amount_paid || 0, true);
    const issued = dateOnly(data.issued_date), due = dateOnly(data.due_date, 'Due date');
    if (issued > today() || due < issued) fail('Check the issue date and due date');
    if (paid.gt(principal)) fail('Paid amount exceeds the debt');
    const result = await financeTransaction(prisma, async tx => {
      if (!await tx.financeParty.findUnique({ where: { id: data.party_id } })) fail('Choose a customer or supplier');
      const { amount_paid: _paid, ...fields } = data;
      const debt = await tx.debt.create({ data: { ...fields, principal, created_by: actor } });
      if (paid.gt(0)) await tx.debtPayment.create({ data: { debt_id: debt.id, amount: paid, payment_date: issued, method: 'opening_balance', request_key: `opening:${debt.id}`, created_by: actor, notes: 'Amount paid before debt tracking began' } });
      await event(tx, debt.id, 'created', actor, { principal: String(principal), opening_paid: String(paid) });
      return getDebt(tx, debt.id);
    });
    res.status(201).json(presentDebt(result));
  }));
  router.patch('/finance/debts/:id', handle(async (req, res) => {
    const data = parse(z.object({ due_date: z.string(), reference: text, notes: text }), req.body);
    dateOnly(data.due_date, 'Due date');
    const result = await financeTransaction(prisma, async tx => {
      const debt = await getDebt(tx, req.params.id);
      if (debt.voided_at) fail('Voided debts cannot be edited');
      if (data.due_date < debt.issued_date) fail('Due date cannot be before the issue date');
      await tx.debt.update({ where: { id: debt.id }, data });
      await event(tx, debt.id, 'terms_updated', actorName(req.user), { before: { due_date: debt.due_date, reference: debt.reference, notes: debt.notes }, after: data });
      const updated = await getDebt(tx, debt.id);
      await syncSource(tx, updated);
      return updated;
    });
    res.json(presentDebt(result));
  }));
  router.post('/finance/debts/:id/payments', handle(async (req, res) => {
    const data = parse(paymentSchema, req.body), amount = money(data.amount);
    dateOnly(data.payment_date, 'Payment date');
    if (data.payment_date > today()) fail('Payment date cannot be in the future');
    const result = await financeTransaction(prisma, async tx => {
      const debt = await getDebt(tx, req.params.id);
      const existing = await tx.debtPayment.findUnique({ where: { request_key: data.request_key } });
      if (existing) {
        if (existing.debt_id !== debt.id || !existing.amount.eq(amount) || existing.payment_date !== data.payment_date || existing.method !== data.method) fail('Payment request key was already used for a different payment', 409);
        return debt;
      }
      if (debt.voided_at) fail('Cannot pay a voided debt');
      if (data.payment_date < debt.issued_date) fail('Payment date cannot be before the debt issue date');
      if (amount.gt(balance(debt).remaining)) fail('Payment exceeds the outstanding balance');
      const payment = await tx.debtPayment.create({ data: { ...data, amount, debt_id: debt.id, created_by: actorName(req.user) } });
      await event(tx, debt.id, 'payment_recorded', actorName(req.user), { payment_id: payment.id, amount: String(amount), payment_date: data.payment_date, method: data.method });
      const updated = await getDebt(tx, debt.id);
      await syncSource(tx, updated);
      return updated;
    });
    res.json(presentDebt(result));
  }));
  router.post('/finance/payments/:id/reverse', handle(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(3).max(1000) }), req.body);
    const result = await financeTransaction(prisma, async tx => {
      const payment = await tx.debtPayment.findUnique({ where: { id: req.params.id, debt: { module: { in: activeFinanceKeys } } } });
      if (!payment) fail('Payment not found', 404);
      if (payment.reversed_at) fail('Payment has already been reversed', 409);
      const actor = actorName(req.user);
      await tx.debtPayment.update({ where: { id: payment.id }, data: { reversed_at: new Date(), reversed_by: actor, reversal_reason: reason } });
      await event(tx, payment.debt_id, 'payment_reversed', actor, { payment_id: payment.id, amount: String(payment.amount), reason });
      const debt = await getDebt(tx, payment.debt_id);
      await syncSource(tx, debt);
      return debt;
    });
    res.json(presentDebt(result));
  }));
  router.post('/finance/debts/:id/void', handle(async (req, res) => {
    const { reason } = parse(z.object({ reason: z.string().trim().min(3).max(1000) }), req.body);
    const result = await financeTransaction(prisma, async tx => {
      const debt = await getDebt(tx, req.params.id);
      if (debt.voided_at) fail('Debt is already void');
      if (debt.source_type) fail('Linked debts must retain their transaction history. Correct payments with a reversal.');
      if (balance(debt).paid.gt(0)) fail('Reverse all payments before voiding this debt');
      await tx.debt.update({ where: { id: debt.id }, data: { voided_at: new Date(), void_reason: reason } });
      await event(tx, debt.id, 'voided', actorName(req.user), { reason });
      return getDebt(tx, debt.id);
    });
    res.json(presentDebt(result));
  }));
  router.get('/finance/sources', handle(async (_req, res) => {
    const linked = new Set((await prisma.debt.findMany({ select: { source_key: true } })).map(d => d.source_key));
    const result = [];
    for (const [type, c] of activeSources) {
      const rows = c.entity ? (await prisma.entityRecord.findMany({ where: { entity: c.entity } })).map(r => ({ ...r.data, id: r.id })) : await prisma[c.delegate].findMany();
      for (const row of rows) {
        if (linked.has(`${type}:${row.id}`)) continue;
        result.push({ type, id: row.id, module: c.module, direction: c.direction, amount: row[c.amount], party_name: row[c.party] || '', date: row[c.date] instanceof Date ? row[c.date].toISOString().slice(0, 10) : row[c.date], payment_status: row.payment_status || 'unknown', amount_paid: row.amount_paid, due_date: row.due_date });
      }
    }
    res.json(result);
  }));
  router.post('/finance/import', handle(async (req, res) => {
    const input = parse(z.object({ source_type: z.enum(activeSources.map(([type]) => type)), source_id: z.string().min(1), amount_paid: z.union([z.string(), z.number()]), due_date: z.string(), party_id: z.string().optional(), party_name: z.string().max(200).optional(), notes: text }), req.body);
    const debt = await financeTransaction(prisma, async tx => {
      const row = await readSource(tx, input.source_type, input.source_id);
      return createLinkedDebt(tx, input.source_type, row, input, actorName(req.user));
    });
    res.status(201).json(presentDebt(debt));
  }));
  return router;
};
