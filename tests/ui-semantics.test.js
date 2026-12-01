import test from 'node:test';
import assert from 'node:assert/strict';
import { farmToday, addFarmDays, farmDateLabel, farmDateTimeLabel, displayDateField } from '../src/lib/farmDate.js';
import { activePlantCount, greenhouseProduction, reconcileSales } from '../src/lib/greenhouseMetrics.js';
import { getGoatModuleData } from '../server/modules/goats/service.js';
import { getPoultryModuleData } from '../server/modules/poultry/service.js';
const fake = values => new Proxy({}, { get: (_,name)=>({findMany:async()=>values[name]||[]}) });
test('farm dates agree across UTC midnight and year boundaries',()=>{
 assert.equal(farmToday(new Date('2026-10-25T23:30:00Z')),'2026-10-26');
 assert.equal(farmToday(new Date('2026-12-31T23:30:00Z')),'2027-01-01');
 assert.equal(addFarmDays('2027-01-01',-1),'2026-12-31');
 assert.equal(farmDateLabel('2026-10-26'),'26th October 2026');
});
test('farm dates use English ordinals and timestamps retain Lagos time across midnight',()=>{
 for (const day of ['1st','2nd','3rd','4th','11th','12th','13th','15th','21st','22nd','23rd','30th','31st']) {
   const iso = '2026-07-' + String(parseInt(day,10)).padStart(2,'0');
   assert.equal(farmDateLabel(iso), day+' July 2026');
 }
 assert.equal(farmDateTimeLabel('2026-12-31T23:07:38Z'),'1st January 2027 at 12:07:38 AM');
 assert.equal(displayDateField('log_date','2026-03-30'),'30th March 2026');
 assert.equal(displayDateField('notes','2026-03-30'),'2026-03-30');
});
test('plant counts use active cycles, preserve explicit zero, and expose unknown values',()=>{
 const cycles=[{id:'a',greenhouse_id:'g',status:'active',planting_date:'2026-08-01',plants_planted:754},{id:'old',greenhouse_id:'g',status:'completed',plants_planted:2000}];
 assert.equal(activePlantCount('g',cycles,[]).value,754);
 assert.equal(activePlantCount('g',cycles,[{greenhouse_id:'g',date:'2026-09-01',active_plants:0}]).value,0);
 assert.equal(activePlantCount('g',cycles,[{greenhouse_id:'g',date:'2026-01-01',active_plants:999}]).value,754);
 assert.equal(activePlantCount('other',cycles,[]).value,null);
 assert.equal(activePlantCount('g',[{id:'a',greenhouse_id:'g',status:'active'}],[]).value,null);
});
test('active-cycle productivity excludes prior crops and unknown denominators',()=>{
 const cycles=[{id:'a',greenhouse_id:'g',status:'active',planting_date:'2026-08-01',plants_planted:100}];
 const harvests=[{greenhouse_id:'g',cycle_id:'a',date:'2026-09-01',kg_harvested:200},{greenhouse_id:'g',cycle_id:'old',date:'2026-07-01',kg_harvested:1000}];
 const result=greenhouseProduction('g',cycles,[],harvests);
 assert.equal(result.yield_per_plant,2);assert.equal(result.excluded_harvests,1);
 assert.equal(greenhouseProduction('g',cycles,[{greenhouse_id:'g',date:'2026-09-01',active_plants:0}],harvests).yield_per_plant,null);
});
test('reconciliation uses sale records once and discloses independent/unmatched sales',()=>{
 const result=reconcileSales([{harvest_record_id:'h',revenue:100},{revenue:50},{harvest_record_id:'outside',revenue:25},{revenue:0,kg_sold:5,price_per_kg:99}],[{id:'h',revenue:100}]);
 assert.equal(result.total,175);assert.equal(result.linked,100);assert.equal(result.independent,50);assert.equal(result.unmatched,25);
});
test('goat chart gaps remain null, alert identity is resolved, opening stock carries into window',async()=>{
 const result=await getGoatModuleData(fake({goat:[{id:'g',tag_number:'GT-1',status:'active',sex:'female',acquisition_date:'2020-01-01'}],goatHealthLog:[{id:'h',goat_id:'g',log_date:'2020-01-01'}]}));
 assert.ok(result.charts.herd_growth.every(row=>row.goats===1));
 assert.ok(result.charts.weight_trend.every(row=>row.avg_weight===null));
 assert.equal(result.summary.health_alerts[0].goat.tag_number,'GT-1');
});
test('poultry distinguishes logged zero from missing and retains archived stock estimates explicitly',async()=>{
 const result=await getPoultryModuleData(fake({poultryFlock:[{id:'f',flock_code:'FL-1',initial_bird_count:10,status:'completed'}],poultryHealthLog:[{id:'h',flock_id:'f',log_date:farmToday()}],poultryDailyLog:[{id:'d',flock_id:'f',log_date:farmToday(),eggs_collected:0,mortality_count:0,culled_count:0}]}));
 assert.equal(result.charts.eggs_trend.at(-1).eggs,0);
 assert.equal(result.charts.eggs_trend[0].eggs,null);
 assert.equal(result.charts.feed_trend.at(-1).feed,null);
 assert.equal(result.summary.recent_health_alerts[0].flock.flock_code,'FL-1');
 assert.equal(result.summary.total_live_birds,10);
 assert.match(result.summary.stock_scope,/archived/);
});
