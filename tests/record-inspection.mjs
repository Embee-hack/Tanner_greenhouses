import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi,entities } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55455','--strictPort'],{stdio:'ignore'});
let browser;const checked=[],errors=[],writes=[];
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55455')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await page.route(url=>url.pathname.startsWith('/api/'),route=>{
  if(route.request().method()!=='GET')writes.push(route.request().url());
  const path=new URL(route.request().url()).pathname;
  if(['/api/entities/PoultryWorker','/api/entities/GoatWorker'].includes(path))return route.fulfill({json:[{...entities.Worker[0],full_name:'Sample worker',poultry_house_id:'house1',pen_id:'pen1'}]});
  if(path==='/api/entities/NurseryDailyLog')return route.fulfill({json:[{id:'nursery1',log_date:'2026-10-26',irrigation_intervals:2,irrigation_minutes_per_interval:5,nutrients_applied:'Sample nutrient'}]});
  const attendance={id:'att1',date:'2026-10-26',worker_id:'worker1',status:'present'};
  if(path==='/api/worker-attendance/bootstrap'||path==='/api/worker-attendance/day')return route.fulfill({json:{workers:[{...entities.Worker[0],full_name:'Sample worker'}],greenhouses:entities.Greenhouse,records:[attendance],attendance:[attendance],grievances:[]}});
  if(path.startsWith('/api/entities/WorkerAttendance'))return route.fulfill({json:path.endsWith('/att1')?attendance:[attendance]});
  if(path==='/api/entities/WorkerGrievance')return route.fulfill({json:[{id:'grievance1',worker_id:'worker1',date:'2026-10-26',title:'Sample safety issue',category:'safety',severity:'medium',status:'open',surcharge_amount:0}]});
  return mockApi(route);
 });
 await fs.mkdir('/tmp/tanner-inspection',{recursive:true});
 const go=async path=>{await page.goto('http://127.0.0.1:55455'+path);await page.locator('main h1').waitFor();};
 const assertReadOnly=async()=>{const dialog=page.getByRole('dialog');await dialog.waitFor({timeout:7000}).catch(error=>{throw new Error(page.url()+': '+error.message);});assert.equal(await dialog.locator('input,textarea,select,[role=combobox]').count(),0,'Inspection must not contain form fields at '+page.url());return dialog;};
 const testEdit=async(info,path)=>{
  await info.getByRole('button',{name:/^Edit( Worker| Incident| Response)?$/i}).first().click();
  const form=page.getByRole('dialog');await form.waitFor();
  const save=form.getByRole('button',{name:/^(Save( changes| Worker)?|Update)$/i}).last();await save.waitFor();assert.ok(await save.isDisabled(),path+' unchanged Save disabled');
  const controls=form.locator('input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([disabled]),textarea:not([disabled])');
  let input;
  for(const control of await controls.all()){if(await control.isVisible()&&await control.getAttribute('readonly')===null){input=control;break;}}
  assert.ok(input,path+' editable field available');
  const old=await input.inputValue(),type=await input.getAttribute('type');
  const next=type==='date'?'2026-10-25':type==='number'?String(Number(old||0)+1):old+' changed';
  await input.fill(next===old?'2026-10-24':next);assert.ok(await save.isEnabled(),path+' changed Save enabled');
  await input.fill(old);assert.ok(await save.isDisabled(),path+' reverted Save disabled');
  const number=form.locator('input[type=number]:visible').first();
  if(await number.count()){const original=await number.inputValue();await number.fill(String(Number(original||0)+1));assert.ok(await save.isEnabled(),path+' numeric edit enables Save');await number.fill(original);assert.ok(await save.isDisabled(),path+' numeric revert disables Save');}

  await form.getByRole('button',{name:/^Cancel$|^Close Edit/}).first().click();
 };
 for(const path of ['/GreenhouseDailyLogs','/NurseryDailyLogs','/NurseryBatches','/CropCycles','/Harvests','/Sales','/Expenses','/UserManagement','/WorkerAttendance','/WorkerGrievances','/poultry/houses','/poultry/flocks','/poultry/daily-logs','/poultry/feed-records','/poultry/health-records','/poultry/workers','/poultry/sales','/poultry/expenses','/goats/pens','/goats/registry','/goats/breeding','/goats/health-records','/goats/weight-logs','/goats/feed-records','/goats/workers','/goats/sales','/goats/expenses']){
  await go(path);
  const card=page.locator('.workflow-page article').first();await card.waitFor({timeout:7000}).catch(error=>{throw new Error(path+': '+error.message);});
  const opener=card.getByRole('button').filter({hasText:/View entry|Weigh-in|Full entry|Inspect|Batch record|Care details|Space details|Profile|Review|Open record|Growth record|Feed details|View record/}).first();
  if(await opener.count())await opener.click();else await card.click({position:{x:8,y:8}});
  const info=await assertReadOnly();
  assert.equal(await info.getByRole('button',{name:/^Save changes$/i}).count(),0);
  if(path==='/GreenhouseDailyLogs'){
   assert.equal(await info.getByText('Fertigation',{exact:true}).count(),0);assert.equal(await info.getByText('—',{exact:true}).count(),0);
   await info.screenshot({path:'/tmp/tanner-inspection/daily-info.png'});
  }
  await testEdit(info,path);checked.push(path);console.log(path+' passed');
 }
 await go('/Inventory');await page.locator('.supply-card').first().getByRole('button',{name:'Item details'}).click();await testEdit(await assertReadOnly(),'/Inventory');checked.push('/Inventory');
 for(const path of ['/Workers','/Incidents','/Treatments']){
  await go(path);const card=page.locator('.workflow-page article').first();await card.waitFor({timeout:7000}).catch(error=>{throw new Error(path+': '+error.message);});await card.getByRole('button',{name:/Profile|Review|Inspect|Response details/}).first().click();await testEdit(await assertReadOnly(),path);checked.push(path);
 }
 // Existing deep links also inspect first rather than opening an editor.
 for(const path of ['/GreenhouseDailyLogs?log=log0','/NurseryDailyLogs?log=nursery1','/CropCycles?cycle=cycle1','/NurseryBatches?batch=batch1','/Sales?sale=sale1','/Expenses?expense=expense1','/Inventory?item=item1','/UserManagement?user=demo-admin','/WorkerAttendance?attendance=att1','/WorkerGrievances?grievance=grievance1','/Harvests?harvest=harvest1','/FarmCalendar?event=event1']){await go(path);await assertReadOnly();}
 await go('/FarmCalendar');await page.getByRole('button',{name:'Open Review irrigation lines',exact:true}).click();await testEdit(await assertReadOnly(),'/FarmCalendar');
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[],'Inspection/cancel/change/revert never writes to the API');
 await go('/GreenhouseDailyLogs?log=log1');await assertReadOnly();
 for(const theme of ['light','dark'])for(const width of [1440,390]){await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.dataset.readingSize='Large';},theme);await page.setViewportSize({width,height:1000});const dialog=await assertReadOnly();assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));await dialog.screenshot({path:`/tmp/tanner-inspection/info-${theme}-${width}.png`});}
 await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();
 const editing=page.getByRole('dialog'),save=editing.getByRole('button',{name:'Save Changes',exact:true});assert.ok(await save.isDisabled());
 const number=editing.locator('input[type=number]:visible').first();const original=await number.inputValue();await number.fill(String(Number(original)+1));assert.ok(await save.isEnabled());
 let submitted;
 await page.route('**/api/entities/GreenhouseDailyLog/*',route=>{if(route.request().method()==='PATCH'){submitted=route.request().postDataJSON();return route.fulfill({json:{...entities.GreenhouseDailyLog[1],...submitted}});}return mockApi(route);});
 await save.click();await editing.waitFor({state:'hidden'});assert.equal(submitted.irrigation_intervals,Number(original)+1,'Changed form submits the intended payload');
const report={recordFlows:checked.length,pages:checked,runtimeErrors:errors,writes:writes.length,mockedEdits:submitted?1:0};
 await fs.writeFile('/tmp/tanner-inspection/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();server.kill('SIGTERM');}
