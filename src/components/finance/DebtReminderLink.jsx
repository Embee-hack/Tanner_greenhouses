import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { financeClient } from '@/api/moduleClient';

export default function DebtReminderLink() {
  const [due, setDue] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const scan = async () => {
      try { const data = await financeClient.reminders(); if (active) { setDue(data); setError(''); } }
      catch (err) { if (active) setError(err.message); }
    };
    void scan();
    const timer = setInterval(scan, 5 * 60 * 1000);
    window.addEventListener('finance-updated', scan);
    return () => { active = false; clearInterval(timer); window.removeEventListener('finance-updated', scan); };
  }, []);
  const overdue = due.filter(d => d.overdue).length;
  return <Link to="/Debts" className={`relative flex items-center gap-1.5 rounded-full border px-2.5 py-2 text-xs ${overdue ? 'text-danger border-danger/40' : 'text-muted-foreground border-border'}`} title={error ? `Debt reminders unavailable: ${error}` : `${overdue} overdue; ${due.length - overdue} due within 7 days`} aria-label={error ? 'Debts. Reminders unavailable.' : `Debts: ${overdue} overdue, ${due.length - overdue} due soon`}>
    <Wallet className="w-4 h-4" /><span className="hidden sm:inline">Debts</span>{error ? <span>!</span> : due.length > 0 && <span className="font-bold">{due.length}</span>}
  </Link>;
}
