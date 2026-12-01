// Semantic meaning is shared by badges, cards and detail dialogs.
const danger = new Set(['open','critical','high','urgent','absent','terminated','abandoned','discarded','ineffective','dead','overdue','failed','error','out_of_stock','unpaid']);
const success = new Set(['active','present','resolved','closed','effective','paid','settled','completed','complete','available','healthy','success']);
const warning = new Set(['pending','partial','late','on_leave','maintenance','medium','low_stock','unit_review','due_soon']);
const info = new Set(['in_progress','investigating','monitoring','treated','planned','scheduled','low','sold','transferred','pregnant','waived']);
export const normalizeStatus = status => String(status || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
export function statusTone(status) {
  const value = normalizeStatus(status);
  return danger.has(value) ? 'danger' : success.has(value) ? 'success' : warning.has(value) ? 'warning' : info.has(value) ? 'info' : 'neutral';
}
