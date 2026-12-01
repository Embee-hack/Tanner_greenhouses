import { activeFinanceKeys } from '../../src/lib/farmAvailability.js';
import nodemailer from 'nodemailer';
import { includeDebt, presentDebt, today } from './core.js';

// Opt-in admin digest. Never sends messages to customers or suppliers.
export const runDebtReminders = async (prisma, transport, from) => {
  const day = today();
  const due = new Date(`${day}T00:00:00Z`); due.setUTCDate(due.getUTCDate() + 7);
  const debts = (await prisma.debt.findMany({ where: { module: { in: activeFinanceKeys }, voided_at: null, due_date: { lte: due.toISOString().slice(0, 10) } }, include: includeDebt })).map(d => presentDebt(d)).filter(d => d.status !== 'settled');
  if (!debts.length) return;
  const admins = await prisma.user.findMany({ where: { role: 'admin' } });
  for (const admin of admins) {
    // The unique claim prevents multiple API instances delivering the same digest.
    // Failed/uncertain deliveries are retained rather than retried automatically.
    let delivery;
    try { delivery = await prisma.debtReminderDelivery.create({ data: { delivery_key: `${day}:${admin.id}`, recipient: admin.email } }); }
    catch (error) { if (error.code === 'P2002') continue; throw error; }
    try {
      await transport.sendMail({ from, to: admin.email, subject: `[Tanner Farm] ${debts.length} debts due or overdue`, text: [
        `Debt reminders for ${day} (Africa/Lagos)`, '',
        ...debts.map(d => `${d.overdue ? 'OVERDUE' : 'DUE SOON'} | ${d.direction === 'receivable' ? 'Owed to us' : 'We owe'} | ${d.party.name} | ${d.module} | ${d.currency} ${d.outstanding} | Due ${d.due_date} | Ref ${d.reference || d.id}`),
        '', 'Open the app’s Debts page to review balances and record payments.'
      ].join('\n') });
      await prisma.debtReminderDelivery.update({ where: { id: delivery.id }, data: { status: 'sent', sent_at: new Date() } });
    } catch (error) {
      await prisma.debtReminderDelivery.update({ where: { id: delivery.id }, data: { status: 'failed' } });
      console.error('Debt reminder delivery failed:', error.message);
    }
  }
};
export const startDebtReminderScheduler = prisma => {
  if (process.env.DEBT_REMINDER_ENABLED !== 'true') return;
  const { SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '465', SMTP_SECURE = 'true', SMTP_USER, SMTP_PASS, SMTP_FROM = SMTP_USER } = process.env;
  if (!SMTP_USER || !SMTP_PASS || !SMTP_FROM) { console.warn('Debt reminders require SMTP_USER, SMTP_PASS and SMTP_FROM.'); return; }
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: SMTP_SECURE === 'true', auth: { user: SMTP_USER, pass: SMTP_PASS }, connectionTimeout: 15000, socketTimeout: 30000 });
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runDebtReminders(prisma, transport, SMTP_FROM); } catch (error) { console.error('Debt reminder check failed:', error.message); } finally { running = false; }
  };
  void run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref();
};
