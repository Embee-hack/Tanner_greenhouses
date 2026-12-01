import RecordInfo, { isRecorded } from './RecordInfo';
import { farmDateLabel } from '@/lib/farmDate';
const duration = (count, minutes) => count==null||count===''?null:`${count} interval${Number(count)===1?'':'s'}${minutes!=null&&minutes!==''?` × ${minutes} minutes`:''}`;
export default function DailyLogInfo({record,house,nursery=false}) {
 const r=record;
 const products=Array.isArray(r.spray_products)?r.spray_products:[];
 const spray=products.map(p=>[p.product_name||p.name,p.dosage!=null&&p.dosage!==''?`${p.dosage} ${p.unit||'ml'}`:null,p.notes].filter(isRecorded).join(' · ')).filter(Boolean);
 const fields=[{label:'Date',value:r.log_date?farmDateLabel(r.log_date):null},...(!nursery?[{label:'Greenhouse',value:house}]:[]),{label:'Irrigation',value:duration(r.irrigation_intervals,r.irrigation_minutes_per_interval)},{label:'Fertigation',value:duration(r.fertigation_intervals,r.fertigation_minutes_per_interval)},
 {label:'Fertilizer',value:r.fertilizer_name},{label:'Fertilizer quantity',value:r.fertilizer_quantity!=null&&r.fertilizer_quantity!==''?`${r.fertilizer_quantity} ${r.fertilizer_unit||'(unit not recorded)'}`:null},{label:'Application method',value:r.fertilizer_method},
 {label:'Nutrients applied',value:r.nutrients_applied},{label:'Pesticide applied',value:r.pesticide_applied||r.pesticide_name},{label:'Fungicide applied',value:r.fungicide_applied||r.fungicide_name},
 ...spray.map((value,i)=>({label:`Spray product ${i+1}`,value})),{label:'Spray water',value:r.spray_water_volume!=null&&r.spray_water_volume!==''?`${r.spray_water_volume} ${r.spray_water_unit||'L'}`:null},
 {label:'Spray method',value:r.spray_method},{label:'Spray notes',value:r.spray_notes},{label:'Fertigation times',value:r.fertigation_times},{label:'Pesticide rate (ml)',value:r.pesticide_rate_ml},{label:'Fungicide rate (ml)',value:r.fungicide_rate_ml},{label:'Spray crop',value:r.spray_crop},{label:'Spray purpose',value:r.spray_purpose},{label:'Spray / care notes',value:r.spraying_notes},{label:'Activities',value:r.activities},{label:'Notes',value:r.additional_notes||r.notes}];
 return <RecordInfo fields={fields} />;
}
