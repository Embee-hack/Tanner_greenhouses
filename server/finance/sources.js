import { getGradeLines } from "../../src/lib/harvestGrades.js";
import { randomUUID } from 'node:crypto';
import { poultrySchemas } from '../modules/poultry/validators.js';
import { goatSchemas } from '../modules/goats/validators.js';
import { actorName, balance, dateOnly, event, fail, includeDebt, money, today, validateTerms } from './core.js';

export const sources = {
  greenhouse_sale: { module: 'greenhouse', direction: 'receivable', entity: 'SalesRecord', amount: 'revenue', party: 'buyer', date: 'date' },
  greenhouse_expense: { module: 'greenhouse', direction: 'payable', entity: 'ExpenseRecord', amount: 'amount', party: 'supplier', date: 'date' },
  poultry_sale: { module: 'poultry', direction: 'receivable', delegate: 'poultrySale', schema: poultrySchemas.sales.create, amount: 'total_amount', party: 'buyer', date: 'sale_date', include: { flock: true } },
  poultry_expense: { module: 'poultry', direction: 'payable', delegate: 'poultryExpense', schema: poultrySchemas.expenses.create, amount: 'amount', party: 'supplier', date: 'expense_date', include: { flock: true } },
  goats_sale: { module: 'goats', direction: 'receivable', delegate: 'goatSale', schema: goatSchemas.sales.create, amount: 'amount', party: 'buyer', date: 'sale_date', include: { goat: true } },
  goats_expense: { module: 'goats', direction: 'payable', delegate: 'goatExpense', schema: goatSchemas.expenses.create, amount: 'amount', party: 'supplier', date: 'expense_date', include: { goat: true, pen: true } },
};
export const sourceConfig = type => sources[type] || fail('Unknown transaction type');
export const readSource = async (tx, type, id) => {
  const c = sourceConfig(type);
  const row = c.entity ? await tx.entityRecord.findUnique({ where: { id } }) : await tx[c.delegate].findUnique({ where: { id } });
  if (!row || (c.entity && row.entity !== c.entity)) fail('Transaction not found', 404);
  return c.entity ? { ...row.data, id: row.id } : row;
};
export const sourceDate = (row, c) => dateOnly(row[c.date] instanceof Date ? row[c.date].toISOString().slice(0, 10) : String(row[c.date] || '').slice(0, 10));
export const saveSource = async (tx, type, id, data, create = false) => {
  const c = sourceConfig(type);
  if (c.entity) {
    return create ? tx.entityRecord.create({ data: { id, entity: c.entity, data } }) : tx.entityRecord.update({ where: { id }, data: { data } });
  }
  return create ? tx[c.delegate].create({ data: { ...data, id }, include: c.include }) : tx[c.delegate].update({ where: { id }, data, include: c.include });
};
export const findParty = (tx, name) => {
  const clean = String(name || '').trim();
  if (!clean || clean.length > 200) fail('A customer or supplier name is required (maximum 200 characters)');
  const key = clean.toLowerCase().replace(/\s+/g, ' ');
  return tx.financeParty.upsert({ where: { name_key: key }, create: { name: clean, name_key: key }, update: {} });
};
export const syncSource = async (tx, debt) => {
  if (!debt.source_type) return;
  const c = sourceConfig(debt.source_type);
  const row = await readSource(tx, debt.source_type, debt.source_id);
  const { paid, remaining } = balance(debt);
  const patch = { amount_paid: Number(paid), payment_status: remaining.eq(0) ? 'paid' : paid.gt(0) ? 'partial' : 'pending', due_date: debt.due_date };
  await saveSource(tx, debt.source_type, debt.source_id, c.entity ? { ...row, ...patch, updated_date: new Date().toISOString() } : patch);
};
export const createLinkedDebt = async (tx, type, row, terms, actor) => {
  const c = sourceConfig(type);
  const key = `${type}:${row.id}`;
  if (await tx.debt.findUnique({ where: { source_key: key } })) fail('This transaction already has a debt record', 409);
  const principal = money(row[c.amount]);
  const paid = money(terms.amount_paid ?? 0, true);
  const issued = sourceDate(row, c);
  const due = dateOnly(terms.due_date, 'Due date');
  if (due < issued || issued > today()) fail('Check the transaction date and due date');
  if (paid.gt(principal)) fail('Paid amount exceeds the transaction amount');
  const party = terms.party_id ? await tx.financeParty.findUnique({ where: { id: terms.party_id } }) : await findParty(tx, terms.party_name || row[c.party]);
  if (!party) fail('Customer or supplier not found');
  const debt = await tx.debt.create({ data: { party_id: party.id, direction: c.direction, module: c.module, currency: 'NGN', principal,
    issued_date: issued, due_date: due, source_key: key, source_type: type, source_id: row.id, reference: terms.reference || row.id,
    notes: terms.notes || null, created_by: actor } });
  if (paid.gt(0)) await tx.debtPayment.create({ data: { debt_id: debt.id, amount: paid, payment_date: issued, method: terms.initial_method || 'opening_balance', notes: terms.initial_method ? 'Initial payment on transaction creation' : 'Amount paid before debt tracking began', request_key: `opening:${debt.id}`, created_by: actor } });
  await event(tx, debt.id, 'created', actor, { source: key, principal: String(principal), opening_paid: String(paid) });
  const full = await tx.debt.findUnique({ where: { id: debt.id }, include: includeDebt });
  await syncSource(tx, full);
  return full;
};
export const writeFinancialSource = async (tx, { type, id = randomUUID(), body, user, create }) => {
  const c = sourceConfig(type);
  const current = create ? {} : await readSource(tx, type, id);
  const linked = create ? null : await tx.debt.findUnique({ where: { source_key: `${type}:${id}` }, include: includeDebt });
  if (user.role !== 'admin' && (linked || ['pending', 'partial'].includes(body.payment_status || current.payment_status))) fail('Admin access required to manage credit transactions', 403);
  const input = { ...current, ...body };
  let data;
  if (c.schema) {
    const parsed = c.schema.safeParse(input);
    if (!parsed.success) fail(parsed.error.issues[0].message);
    data = parsed.data;
  } else {
    data = { ...input, id };
    for (const key of ['created_by', 'created_by_name', 'created_by_email', 'updated_by', 'updated_by_name', 'updated_by_email']) delete data[key];
    const name = user.full_name || user.email;
    Object.assign(data, { created_date: current.created_date || new Date().toISOString(), updated_date: new Date().toISOString(), created_by_name: current.created_by_name || name, created_by_email: current.created_by_email || user.email, updated_by_name: name });
    if (type === 'greenhouse_sale') {
      const quantity = Number(input.kg_sold), price = Number(input.price_per_kg);
      if (!Number.isFinite(quantity) || !Number.isFinite(price) || quantity < 0 || price < 0) fail('Sale quantity and price must be non-negative numbers');
      data.revenue = Number((quantity * price).toFixed(2));
    }
  }
  const principal = money(data[c.amount], true);
  const issued = sourceDate(data, c);
  if (issued > today()) fail('Transaction date cannot be in the future');
  if (linked) {
    // The debt ledger owns financial terms after linking; generic source edits
    // cannot overwrite a payment or erase its history.
    if (!principal.eq(linked.principal) || String(input[c.party] || '') !== String(current[c.party] || '') || issued !== sourceDate(current, c)) fail('Amount, party and transaction date are locked. Manage linked debt payments on the Debts page.', 409);
    const { paid, remaining } = balance(linked);
    Object.assign(data, { amount_paid: Number(paid), payment_status: remaining.eq(0) ? 'paid' : paid.gt(0) ? 'partial' : 'pending', due_date: linked.due_date });
  } else {
    const status = input.payment_status || 'paid';
    const paid = status === 'paid' ? principal : money(input.amount_paid, true);
    validateTerms({ principal, paid, status, due_date: input.due_date, issued_date: issued });
    Object.assign(data, { payment_status: status, amount_paid: Number(paid), due_date: status === 'paid' ? null : input.due_date });
  }
  if (c.party === 'supplier') data.supplier = String(input.supplier || '').trim() || null;
  // Prisma-generated and relation fields never come from the request body.
  if (!c.entity) data = Object.fromEntries(Object.entries(data).filter(([key]) => !['id', 'created_at', 'updated_at', 'flock', 'goat', 'pen'].includes(key)));
  const saved = await saveSource(tx, type, id, data, create);
  const output = c.entity ? saved.data : saved;
  if (!linked && data.payment_status !== 'paid') await createLinkedDebt(tx, type, { ...output, id }, { amount_paid: data.amount_paid, due_date: data.due_date, initial_method: ['cash', 'bank'].includes(input.payment_method) ? input.payment_method : 'bank' }, actorName(user));
  if (linked) await event(tx, linked.id, 'source_updated', actorName(user), { source: `${type}:${id}` });
  return output;
};
export const removeFinancialSources = async (tx, type, ids) => {
  const c = sourceConfig(type);
  if (await tx.debt.count({ where: { source_key: { in: ids.map(id => `${type}:${id}`) } } })) fail('A linked debt protects this transaction from deletion. Keep its payment history and audit trail.', 409);
  return c.entity ? tx.entityRecord.deleteMany({ where: { entity: c.entity, id: { in: ids } } }) : tx[c.delegate].deleteMany({ where: { id: { in: ids } } });
};

// The combined harvest form writes all grade sales and their debts in the same
// transaction. A rejected source edit must not leave the harvest half updated.
export const writeHarvest = async (tx, { id = randomUUID(), body, user, create }) => {
  const old = create ? null : await tx.entityRecord.findUnique({ where: { id } });
  if (!create && (!old || old.entity !== 'HarvestRecord')) fail('Harvest not found', 404);
  const input = { ...(old?.data || {}), ...body };
  const lines = Array.isArray(input.grade_lines) ? input.grade_lines : getGradeLines(input);
  if (!input.greenhouse_id || !(input.crop_type_id || input.crop_type)) fail('Choose a greenhouse and crop');
  dateOnly(input.date, 'Harvest date');
  if (input.date > today()) fail('Harvest date cannot be in the future');
  const normalizeKey = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const seen = new Set();
  for (const line of lines) {
    const key = normalizeKey(line.key || line.label);
    if (!key || seen.has(key)) fail('Harvest grades must be named and unique');
    seen.add(key);
    if (['harvested_kg', 'sold_kg', 'price_per_kg'].some(key => !Number.isFinite(Number(line[key] || 0)) || Number(line[key] || 0) < 0)) fail('Harvest quantities and prices must be non-negative');
    if (Number(line.sold_kg) > Number(line.harvested_kg)) fail('Sold quantity cannot exceed harvested quantity');
  }
  const desired = lines.filter(line => Number(line.sold_kg) > 0);
  const existing = (await tx.entityRecord.findMany({ where: { entity: 'SalesRecord', data: { path: ['harvest_record_id'], equals: id } } })).map(row => ({ ...row.data, id: row.id }));
  const currentByGrade = new Map(existing.map(row => [normalizeKey(row.sale_grade), row]));
  const totals = desired.map(line => Math.round(Number(line.sold_kg) * Number(line.price_per_kg) * 100));
  const totalCents = totals.reduce((sum, value) => sum + value, 0);
  if (!Number.isSafeInteger(totalCents)) fail('Harvest sale total is too large');
  const status = create ? input.payment_status || 'paid' : 'paid';
  const paidTotal = status === 'paid' ? totalCents : Math.round(Number(money(input.amount_paid ?? 0, true)) * 100);
  if (totalCents > 0) validateTerms({ principal: money((totalCents / 100).toFixed(2)), paid: money((paidTotal / 100).toFixed(2), true), status, due_date: input.due_date, issued_date: input.date });
  if (user.role !== 'admin' && status !== 'paid') fail('Admin access required to manage credit transactions', 403);
  let remainingPaid = paidTotal, remainingTotal = totalCents;
  for (const [index, line] of desired.entries()) {
    const amount = totals[index];
    const allocated = remainingTotal ? Number(BigInt(remainingPaid) * BigInt(amount) / BigInt(remainingTotal)) : 0;
    remainingPaid -= allocated; remainingTotal -= amount;
    const oldSale = currentByGrade.get(normalizeKey(line.key || line.label));
    const row = { date: input.date, buyer: input.buyer || '', greenhouse_id: input.greenhouse_id, crop_type_id: input.crop_type_id || null, variety_id: input.variety_id || null, crop_type: input.crop_type || '', variety: input.variety || '', kg_sold: Number(line.sold_kg), price_per_kg: Number(line.price_per_kg), revenue: amount / 100, harvest_record_id: id, sale_grade: line.label || line.key, notes: input.notes || null };
    if (!oldSale) Object.assign(row, { payment_status: allocated === amount ? 'paid' : allocated > 0 ? 'partial' : 'pending', amount_paid: (allocated / 100).toFixed(2), due_date: input.due_date, payment_method: input.payment_method || 'bank' });
    await writeFinancialSource(tx, { type: 'greenhouse_sale', id: oldSale?.id, body: row, user, create: !oldSale });
  }
  const desiredKeys = new Set(desired.map(line => normalizeKey(line.key || line.label)));
  const removed = existing.filter(row => !desiredKeys.has(normalizeKey(row.sale_grade)));
  if (removed.length) await removeFinancialSources(tx, 'greenhouse_sale', removed.map(row => row.id));
  const data = { ...input, id, revenue: totalCents / 100, created_date: old?.data?.created_date || new Date().toISOString(), updated_date: new Date().toISOString(), created_by_name: old?.data?.created_by_name || user.full_name || user.email, created_by_email: old?.data?.created_by_email || user.email, updated_by_name: user.full_name || user.email };
  // Payment totals live on the sales and debt ledger, where subsequent payments
  // update them. Do not persist a stale aggregate on the harvest record.
  for (const key of ['payment_status', 'amount_paid', 'due_date', 'payment_method', 'supplier', 'created_by', 'updated_by', 'updated_by_email']) delete data[key];
  if (create) await tx.entityRecord.create({ data: { id, entity: 'HarvestRecord', data } });
  else await tx.entityRecord.update({ where: { id }, data: { data } });
  return data;
};
export const removeHarvests = async (tx, ids) => {
  const sales = await tx.entityRecord.findMany({ where: { entity: 'SalesRecord', OR: ids.map(id => ({ data: { path: ['harvest_record_id'], equals: id } })) } });
  if (sales.length) await removeFinancialSources(tx, 'greenhouse_sale', sales.map(row => row.id));
  return tx.entityRecord.deleteMany({ where: { entity: 'HarvestRecord', id: { in: ids } } });
};
