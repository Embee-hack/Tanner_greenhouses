import { getPoultryModuleData } from '../server/modules/poultry/service.js';
import { getGoatModuleData } from '../server/modules/goats/service.js';
export const fixtureDay = '2026-10-26';
const stamp = { created_at: '2026-01-01T10:00:00Z', created_date: '2026-01-01T10:00:00Z', updated_date: '2026-10-26T10:00:00Z', created_by_name: 'Demo team' };
export const entities = {
 User:[{id:'demo-admin',full_name:'Demo owner',email:'demo@example.test',role:'admin'},{id:'demo-manager',full_name:'Demo manager',email:'manager@example.test',role:'farm_manager'}],
 Treatment:[{id:'response1',greenhouse_id:'gh1',date:fixtureDay,treatment_type:'inspection',chemical_name:'Leaf inspection',notes:'Review plant response',handled_by:'Demo team',effectiveness:'monitoring'}],
 ActivityLog:[{id:'activity1',created_date:'2026-10-26T09:00:00Z',entity:'Greenhouse',entity_id:'gh1',action:'update',summary:'Sample greenhouse record updated',actor_name:'Demo owner'}],
 Greenhouse: [{ id:'gh1', code:'GH-01', name:'East house', status:'active', area_sqm:600, capacity:1000, block:'East' }, { id:'gh2', code:'GH-02', name:'West house', status:'active', area_sqm:600, capacity:1000 }],
 CropType: [{ id:'crop1', name:'Sweet pepper', status:'active' }], CropVariety: [{ id:'var1', crop_type_id:'crop1', name:'Bell pepper' }],
 CropCycle: [{ id:'cycle1', greenhouse_id:'gh1', crop_type_id:'crop1', crop_type:'Sweet pepper', variety:'Bell pepper', planting_date:'2026-08-01', plants_planted:754, status:'active' },{id:'cycle2',greenhouse_id:'gh2',plants_planted:600,status:'active',planting_date:'2026-08-01',crop_type:'Sweet pepper'}],
 PlantPopulationLog: [{ id:'pop1', greenhouse_id:'gh2', date:fixtureDay, active_plants:580 }],
 HarvestRecord: [{ id:'harvest1', greenhouse_id:'gh1', cycle_id:'cycle1', date:fixtureDay, crop_type:'Sweet pepper', kg_harvested:120, kg_sold:100, revenue:150000, grade_lines:[{key:'grade_a',label:'Grade A',harvested_kg:120,sold_kg:100,price_per_kg:1500}] }],
 SalesRecord: [{id:'sale1',greenhouse_id:'gh1',harvest_record_id:'harvest1',sale_grade:'Grade A',date:fixtureDay,buyer:'Sample buyer',crop_type:'Sweet pepper',kg_sold:100,price_per_kg:1500,revenue:150000,payment_status:'partial',amount_paid:50000},{id:'sale2',date:'2026-09-15',buyer:'Sample customer',crop_type:'Sweet pepper',kg_sold:40,price_per_kg:1200,revenue:48000,payment_status:'paid',amount_paid:48000}],
 ExpenseRecord: [{id:'expense1',greenhouse_id:'gh1',date:fixtureDay,category:'fertilizer',amount:25000,payment_method:'bank',description:'Crop nutrition'},{id:'expense2',date:'2026-09-15',category:'transport',amount:5000,payment_method:'cash',description:'Shared farm transport'}],
 GreenhouseDailyLog: Array.from({length:31},(_,i)=>({id:`log${i}`,greenhouse_id:i%2?'gh2':'gh1',log_date:i<2?fixtureDay:`2026-09-${String(30-i%25).padStart(2,'0')}`,irrigation_intervals:3,irrigation_minutes_per_interval:10,fertilizer_name:i%2?'Calcium nitrate':null,fertilizer_quantity:2,additional_notes:'Routine crop round'})),
 Incident:[{id:'incident1',greenhouse_id:'gh1',date:'2026-10-20',incident_type:'pest',severity:'medium',status:'monitoring',title:'Inspect east-side leaves',description:'Follow-up observation',affected_plants:8}],
 InventoryItem:[{id:'item1',name:'Calcium nitrate',category:'fertilizer',unit:'kg',quantity_in_stock:40,reorder_level:10,unit_cost:2500,purchase_date:'2026-10-20'}],
 Worker:[{id:'worker1',name:'Sample worker',full_name:'Sample worker',role:'grower',status:'active',greenhouse_ids:['gh1'],salary:100000,hire_date:'2026-01-01'}],
 WorkerRole:[{id:'role1',name:'Grower',key:'grower'}], CalendarEvent:[{id:'event1',title:'Review irrigation lines',date:fixtureDay,event_type:'maintenance',greenhouse_id:'gh1'}],
 NurseryBatch:[{id:'batch1',seed_name:'Sweet pepper',variety:'Bell pepper',greenhouse_id:'gh1',status:'active',planting_date:'2026-10-01',seeds_sown:200,trays_used:4}],
};
Object.values(entities).forEach(rows=>rows.forEach(row=>Object.assign(row,stamp)));
export const livestock = {
 poultryHouse:[{id:'house1',name:'Layer house',status:'active',capacity:1000}], poultryFlock:[{id:'flock1',poultry_house_id:'house1',flock_code:'FL-001',bird_type:'layer',breed:'ISA Brown',purpose:'egg',start_date:'2026-08-01',initial_bird_count:500,status:'active'}],
 poultryDailyLog:[{id:'plog1',flock_id:'flock1',log_date:fixtureDay,eggs_collected:340,bad_eggs:4,mortality_count:0,culled_count:0,feed_consumed:40},{id:'plog2',flock_id:'flock1',log_date:'2026-10-20',eggs_collected:320,mortality_count:1}],
 poultryFeedLog:[{id:'pfeed1',flock_id:'flock1',log_date:fixtureDay,feed_type:'Layer mash',quantity:40,unit:'kg',cost:30000}], poultryHealthLog:[{id:'phealth1',flock_id:'flock1',log_date:'2026-10-20',issue_type:'vaccination',affected_count:499,treatment:'Routine vaccination'}],
 poultrySale:[{id:'psale1',flock_id:'flock1',sale_date:fixtureDay,sale_type:'eggs',quantity:300,unit_price:150,total_amount:45000,buyer:'Sample buyer',payment_status:'paid',amount_paid:45000}], poultryExpense:[{id:'pexp1',flock_id:'flock1',expense_date:fixtureDay,category:'feed',amount:30000,payment_method:'bank'}],
 goatPen:[{id:'pen1',name:'Main pen',status:'active',capacity:20}], goat:[{id:'goat1',tag_number:'GT-001',name:'Ada',sex:'female',breed:'West African Dwarf',status:'active',pen_id:'pen1',acquisition_date:'2026-01-01',current_weight:28},{id:'goat2',tag_number:'GT-002',name:'Obi',sex:'male',breed:'West African Dwarf',status:'active',pen_id:'pen1',acquisition_date:'2026-01-01',current_weight:32}],
 goatBreedingLog:[{id:'breed1',doe_goat_id:'goat1',buck_goat_id:'goat2',mating_date:'2026-06-01',expected_kidding_date:'2026-11-01',kids_born_count:0,kids_alive_count:0}],
 goatHealthLog:[{id:'ghealth1',goat_id:'goat1',log_date:'2026-10-20',issue_type:'checkup',treatment:'Routine observation'}], goatWeightLog:[{id:'weight1',goat_id:'goat1',log_date:'2026-09-20',weight:26},{id:'weight2',goat_id:'goat1',log_date:fixtureDay,weight:28}], goatFeedLog:[{id:'gfeed1',pen_id:'pen1',log_date:fixtureDay,feed_type:'Forage',quantity:12,unit:'kg'}], goatSale:[{id:'gsale1',goat_id:'goat2',sale_date:'2026-02-15',amount:118000,buyer:'Sample buyer',payment_status:'pending',amount_paid:0}],goatExpense:[{id:'gexp1',pen_id:'pen1',expense_date:fixtureDay,amount:15000,category:'feed',payment_method:'bank'}],
};
Object.values(livestock).forEach(rows=>rows.forEach(row=>Object.assign(row,stamp)));
const fakePrisma=Object.fromEntries(Object.entries(livestock).map(([key,rows])=>[key,{findMany:async()=>structuredClone(rows)}]));
export const dashboard = {greenhouses:entities.Greenhouse,cycles:entities.CropCycle,harvests:entities.HarvestRecord,sales:entities.SalesRecord,expenses:entities.ExpenseRecord,popLogs:entities.PlantPopulationLog,incidents:entities.Incident,inventoryItems:entities.InventoryItem,workers:entities.Worker,workerCount:1,calendarEvents:entities.CalendarEvent};
export const routes = ['/modules','/Dashboard','/Greenhouses','/GreenhouseDailyLogs','/CropCycles','/Harvests','/Inventory','/NurseryBatches','/NurseryDailyLogs','/Incidents','/Treatments','/Sales','/Expenses','/Workers','/WorkerAttendance','/WorkerGrievances','/FarmCalendar','/Compare','/UserManagement','/Settings','/GreenhouseDetail?id=gh1','/ActivityLog','/Debts',...['','houses','flocks','daily-logs','feed-records','health-records','workers','sales','expenses','analytics','debts'].map(p=>'/poultry'+(p?'/'+p:'')),...['','pens','registry','breeding','health-records','weight-logs','feed-records','workers','sales','expenses','analytics','debts'].map(p=>'/goats'+(p?'/'+p:''))];
const resourceMap={'poultry/houses':'poultryHouse','poultry/flocks':'poultryFlock','poultry/daily-logs':'poultryDailyLog','poultry/feed-logs':'poultryFeedLog','poultry/health-logs':'poultryHealthLog','poultry/sales':'poultrySale','poultry/expenses':'poultryExpense','goats/pens':'goatPen','goats/registry':'goat','goats/breeding':'goatBreedingLog','goats/health-logs':'goatHealthLog','goats/weight-logs':'goatWeightLog','goats/feed-logs':'goatFeedLog','goats/sales':'goatSale','goats/expenses':'goatExpense'};
export const mockApi = async route => {
 const req=route.request(), url=new URL(req.url()), path=url.pathname.replace(/^\/api\//,'');
 const json=data=>route.fulfill({json:data,headers:{'Access-Control-Allow-Origin':'*'}});
 if(req.method()!=='GET' && req.method()!=='OPTIONS') return route.fulfill({status:403,json:{error:'UI fixture mode: writes are blocked'}});
 if(req.method()==='OPTIONS') return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, OPTIONS'}});
 if(path==='auth/me') return json({id:'demo-admin',full_name:'Demo owner',email:'demo@example.test',role:process.env.UI_ROLE||'admin'});
 if(path==='events') return route.fulfill({contentType:'text/event-stream',body:'data: {"type":"connected"}\n\n'});
 if(path==='dashboard/greenhouse') return json(dashboard);
 if(path==='poultry/dashboard'||path==='poultry/analytics') return json(await getPoultryModuleData(fakePrisma));
 if(path==='goats/dashboard'||path==='goats/analytics') return json(await getGoatModuleData(fakePrisma));
 if(path==='workers/bootstrap') return json({workers:entities.Worker,greenhouses:entities.Greenhouse,roles:entities.WorkerRole,workerRoles:entities.WorkerRole,blocks:[]});
 if(path==='worker-attendance/bootstrap'||path==='worker-attendance/day') return json({workers:entities.Worker,greenhouses:entities.Greenhouse,attendance:[],records:[],grievances:[]});
 if(path==='users') return json([{id:'demo-admin',full_name:'Demo owner',email:'demo@example.test',role:'admin'}]);
 if(path==='fx') return json({rate:1});
 if(path.startsWith('entities/')) {const [,name,id]=path.split('/'); const rows=entities[name]||[];if(id&&id!=='filter')return json(rows.find(r=>r.id===id)||{});return json(rows);}
 for(const [resource,key]of Object.entries(resourceMap)){if(path===resource||path.startsWith(resource+'/'))return json(livestock[key].map(row=>({...row,...(row.pen_id?{pen:livestock.goatPen.find(p=>p.id===row.pen_id)}:{}),...(row.goat_id?{goat:livestock.goat.find(g=>g.id===row.goat_id)}:{}),...(row.doe_goat_id?{doe_goat:livestock.goat.find(g=>g.id===row.doe_goat_id),buck_goat:livestock.goat.find(g=>g.id===row.buck_goat_id)}:{}),...(row.flock_id?{flock:livestock.poultryFlock.find(f=>f.id===row.flock_id)}:{}),...(row.poultry_house_id?{poultry_house:livestock.poultryHouse.find(h=>h.id===row.poultry_house_id)}:{})})));}
 return json([]);
};
