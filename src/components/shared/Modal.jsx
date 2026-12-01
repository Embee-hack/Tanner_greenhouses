import { EditFormContext, useEditState } from './EditFormContext';
import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
export default function Modal({ open, onClose, title, children, size = 'md', returnFocusRef, formValue, editKey, isEditing = /^edit\b|^update\b/i.test(String(title)) }) {
  const editState = useEditState(formValue, isEditing, open, editKey);
  const restoreTarget = useRef(null);
  const content = useRef(null);
  const previousOpen = useRef(false);
  if (open && !previousOpen.current) {
    const active = document.activeElement;
    const menu = active?.closest?.('[role="menu"]');
    restoreTarget.current = returnFocusRef?.current || (menu && document.getElementById(menu.getAttribute('aria-labelledby'))) || active;
  }
  previousOpen.current = open;
  const sizes = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' };
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
    <Dialog.Content aria-modal="true" aria-describedby={undefined} ref={content} onOpenAutoFocus={event => {
      const first = [...(content.current?.querySelectorAll('input:not([type=hidden]),textarea,select,[role=combobox]') || [])].find(node=>!node.disabled && node.getClientRects().length);
      if(first) { event.preventDefault(); first.focus({preventScroll:true}); }
    }} onCloseAutoFocus={e => { e.preventDefault(); const target = restoreTarget.current; if(target?.isConnected && target !== document.body) target.focus(); else document.getElementById("main-content")?.focus(); }} className={cn('fixed inset-0 z-50 flex flex-col bg-card text-foreground shadow-xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[calc(100%-3rem)] sm:max-h-[90dvh] sm:rounded-xl border outline-none', sizes[size])}>
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b shrink-0"><Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title><Dialog.Close aria-label={`Close ${title}`} className="w-11 h-11 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted"><X className="h-5 w-5" /></Dialog.Close></div>
      <EditFormContext.Provider value={editState}><div onKeyDownCapture={event=>{if(editState.editing&&!editState.dirty&&event.key==='Enter'&&event.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=file])')){event.preventDefault();event.stopPropagation();}}} onSubmitCapture={event=>{if(editState.editing&&!editState.dirty){event.preventDefault();event.stopPropagation();}}} className="task-dialog-body overflow-y-auto overscroll-contain px-4 py-5 sm:p-6 min-h-0 flex-1">{children}</div></EditFormContext.Provider>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
