import { useId } from 'react';
import { cn } from '@/lib/utils';
import { FieldContext } from './FieldContext';
export default function FormField({ label, error, help, required, children, className }) {
  const id = useId();
  const value = { id, labelId: label ? `${id}-label` : undefined, helpId: help ? `${id}-help` : undefined, errorId: error ? `${id}-error` : undefined, invalid: Boolean(error), required };
  return <FieldContext.Provider value={value}><div className={cn('space-y-2 min-w-0', className)}>
    {label && <label id={value.labelId} className="block text-sm font-medium text-foreground">{label}{required && <span aria-hidden="true" className="text-danger ml-1">*</span>}</label>}
    {children}
    {help && <p id={value.helpId} className="text-sm text-muted-foreground">{help}</p>}
    {error && <p id={value.errorId} role="alert" className="text-sm text-danger">{error}</p>}
  </div></FieldContext.Provider>;
}
