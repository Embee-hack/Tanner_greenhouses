import { createContext, useContext, useId } from 'react';
export const FieldContext = createContext(null);
export function useFieldControl(props = {}) {
  const field = useContext(FieldContext);
  const ownId = useId();
  return {
    id: props.id || `${field?.id || 'control'}-${ownId}`,
    'aria-labelledby': props['aria-label'] ? undefined : field?.labelId,
    'aria-describedby': [field?.helpId, field?.errorId, props['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'aria-invalid': field?.invalid || undefined,
    'aria-required': field?.required || props.required || undefined,
    required: field?.required || props.required || undefined,
  };
}
