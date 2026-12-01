import { displayDateField } from '@/lib/farmDate.js';
import { actionText } from './EditFormContext';
export function isRecorded(value) {
  if(value==null)return false;
  if(typeof value==='string')return Boolean(value.trim())&&!/^(—|-|not recorded|no (products|watering intervals|activity notes|additional notes|extra notes) logged|no activity notes)$/i.test(value.trim());
  return true;
}
export function infoFields(row, columns) {
  return columns.filter(c=>c.label&&!['actions','__actions','select','__select'].includes(c.key)).flatMap(c=>{
    const value=displayDateField(c.key, c.render ? c.render(row[c.key],row) : row[c.key]);
    if(!isRecorded(value)||(typeof value!=='boolean'&&!isRecorded(actionText(value))))return [];
    if(!c.render&&(/_ids?$/.test(c.key)||/^[a-f0-9]{8}-[a-f0-9-]{27,}$/i.test(String(value))))return [];
    return [{label:c.label,value}];
  });
}
export default function RecordInfo({fields,children}) {
 const filled=fields.filter(field=>isRecorded(field.value)&&(typeof field.value==='boolean'||isRecorded(actionText(field.value))));
 return <div className="record-info"><dl>{filled.map((field,i)=><div key={`${field.label}-${i}`} className={/notes|description|activity|spray|issue|resolution|treatment/i.test(field.label)?'record-info-wide':undefined}><dt>{field.label}</dt><dd>{typeof field.value==='boolean'?(field.value?'Yes':'No'):field.value}</dd></div>)}</dl>{!filled.length&&<p className="text-sm text-muted-foreground">No additional information recorded.</p>}{children}</div>;
}
