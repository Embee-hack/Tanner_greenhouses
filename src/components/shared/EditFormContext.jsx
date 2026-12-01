import { createContext, useContext, useRef } from 'react';
export const EditFormContext = createContext(null);
export const useEditForm = () => useContext(EditFormContext);
const normalize = value => {
  if(value==null||value==='')return undefined;
  if(typeof value==='number')return String(value);
  if(Array.isArray(value))return value.map(normalize);
  if(typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,normalize(value[key])]).filter(([,item])=>item!==undefined));
  return value;
};
const canonical = value => JSON.stringify(normalize(value));
export function useEditState(value, editing, open, key) {
  const baseline=useRef({open:false,editing:false,key:undefined,value:''});
  const serialized=canonical(value);
  if(open&&(!baseline.current.open||(editing&&!baseline.current.editing)||key!==baseline.current.key))baseline.current.value=serialized;
  baseline.current.open=open; baseline.current.editing=editing; baseline.current.key=key;
  return {editing:editing&&value!==undefined,dirty:serialized!==baseline.current.value};
}
export const actionText = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(actionText).join(' ') : actionText(node.props?.children ?? node.props?.status);

export function EditFormScope({value,editing,recordKey,children}) {
 const state=useEditState(value,editing,true,recordKey);
 return <EditFormContext.Provider value={state}>{children}</EditFormContext.Provider>;
}
