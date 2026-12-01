// Purpose-built layout checks use anonymous records and block all API writes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs/promises';
import { mockApi, entities } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55446','--strictPort'],{env:{...process.env,VITE_API_BASE_URL:''},stdio:'ignore'});
const root='/tmp/tanner-page-layouts';await fs.mkdir(root,{recursive:true});let browser;
const checks=[];
const attendanceWorkers=Array.from({length:30},(_,i)=>({id:`roster-worker-${i}`,full_name:`Sample Worker ${String(i+1).padStart(2,'0')}`,status:'active',role:'grower'}));
const attendanceRecords=attendanceWorkers.map((worker,i)=>({id:`attendance-${i}`,worker_id:worker.id,date:'2026-10-02',status:i===1?'absent':i===2?'late':'present',check_in_time:i===0?'08:00':null}));
attendanceRecords.push({id:'older-attendance',worker_id:attendanceWorkers[0].id,date:'2026-10-01',status:'absent'});

review: try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55446')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1920,height:1080},acceptDownloads:true});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await page.route(url=>url.pathname.startsWith('/api/'),route=>{
  const path=new URL(route.request().url()).pathname;
  if(route.request().method()==='GET'&&path==='/api/worker-attendance/bootstrap')return route.fulfill({json:{workers:attendanceWorkers,records:attendanceRecords,greenhouses:entities.Greenhouse,grievances:[]}});
  if(route.request().method()==='GET'&&path==='/api/worker-attendance/day')return route.fulfill({json:attendanceRecords.filter(row=>row.date===new URL(route.request().url()).searchParams.get('date'))});
  if(route.request().method()==='GET'&&path==='/api/entities/NurseryDailyLog')return route.fulfill({json:[{id:'nursery-log',greenhouse_id:'89bc6872-b712-4a2c-aca5-aca9ba05b254',log_date:'2026-04-24',irrigation_intervals:2,irrigation_minutes_per_interval:1,nutrients_applied:'Sample nursery nutrition',activities:'Inspect seedlings'}]});
  if(route.request().method()==='GET'&&path==='/api/entities/InventoryItem')return route.fulfill({json:[...entities.InventoryItem,{id:'supply2',name:'Sample packing bags',category:'packaging',unit:'pieces',quantity_in_stock:100,unit_cost:100,supplier:'Sample supplier'},{id:'supply3',name:'Sample crop spray',category:'pesticide',unit:'L',quantity_in_stock:0,unit_cost:null}]});
  return mockApi(route);
 });
 const go=async path=>{await page.goto('http://127.0.0.1:55446'+path);await page.locator('main h1').waitFor();await page.waitForTimeout(100);};
 await go('/NurseryDailyLogs');
 const journal=page.locator('.journal-entry').first();await journal.waitFor();
 assert.equal(await journal.getByText('Nursery care log',{exact:true}).count(),1);
 assert.ok(!(await journal.textContent()).includes('89bc6872'),'Do not display the unresolved internal ID');
 await journal.getByText('Sample nursery nutrition',{exact:true}).waitFor();
 await journal.click({position:{x:10,y:10}});
 await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Nursery Daily Log'}).waitFor();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 const openJournal=journal.getByRole('button',{name:/Open nursery care log for/});
 for(const key of ['Enter','Space']){await openJournal.focus();await page.keyboard.press(key);await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Nursery Daily Log'}).waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();}
 await journal.getByRole('button',{name:'Actions for nursery log on 2026-04-24'}).click();
 assert.equal(await page.getByRole('dialog').count(),0,'Action menu must not open the entry');
 await page.keyboard.press('Escape');
 await journal.getByRole('button',{name:'Full entry'}).click();await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Nursery Daily Log'}).waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await journal.screenshot({path:root+'/nursery-journal.png'});
 checks.push('Nursery journal uses a readable identity and real nutrition fields; whole card, Enter/Space and Full entry open the record; menu remains independent');
 if(process.env.UI_LAYOUT_FOCUS==='journal'){assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,runtimeErrors:errors}));break review;}
 await go('/Inventory');await page.locator('.supply-card').first().waitFor();assert.equal(await page.locator('.supply-card').count(),3);
 assert.ok(await page.getByRole('heading',{name:'Restock before the next farm round.',exact:true}).isVisible());
 await page.getByRole('button',{name:'Review stock needs',exact:true}).click();assert.equal(await page.locator('.supply-card').count(),1);assert.match(await page.locator('.supply-card h3').innerText(),/Sample crop spray/);
 await page.getByRole('button',{name:'Show all supplies',exact:true}).click();
 await page.getByRole('button',{name:/^Packaging/i}).click();assert.equal(await page.locator('.supply-card').count(),1);
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export',exact:true}).click();const csv=await fs.readFile(await (await download).path(),'utf8');assert.match(csv,/Sample packing bags/);assert.doesNotMatch(csv,/Sample crop spray/);
 await page.getByRole('button',{name:'Table view',exact:true}).click();await page.getByRole('cell',{name:'Sample packing bags',exact:true}).waitFor();
 checks.push('Inventory shelves, attention filter, categories, table and filtered CSV');
 await go('/CropCycles');await page.locator('.cycle-row').first().waitFor();assert.equal(await page.locator('.cycle-row').count(),2);
 await page.getByRole('button',{name:'Inspect',exact:true}).first().click();await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Crop Cycle',exact:true}).waitFor();await page.keyboard.press('Escape');
 checks.push('Crop variety sections and timeline inspect opens the existing edit workflow');
 await go('/NurseryBatches');await page.locator('.batch-card').first().waitFor();assert.equal(await page.locator('.tray-grid > span').count(),4);assert.match(await page.locator('.batch-counts').innerText(),/200/);await page.getByRole('button',{name:'Batch record',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Nursery Batch',exact:true}).waitFor();await page.keyboard.press('Escape');
 checks.push('Nursery seed trays, recorded counts and existing batch edit workflow');
 await go('/GreenhouseDailyLogs');await page.locator('.round-house').first().waitFor();await page.getByLabel('Round date',{exact:true}).fill('2026-11-15');await page.locator('.round-house').first().click();const daily=page.getByRole('dialog',{name:'Add Greenhouse Daily Log',exact:true});await daily.waitFor();assert.equal(await daily.getByLabel('Log Date',{exact:false}).inputValue(),'2026-11-15');await page.keyboard.press('Escape');checks.push('House-round picker opens the existing daily form with chosen house/date');
 for(const [path,selector]of [['/Incidents','.triage-board'],['/Treatments','.response-layout'],['/Sales','.ledger'],['/Expenses','.ledger'],['/Workers','.team-layout'],['/UserManagement','.access-roles'],['/poultry/health-records','.care-columns'],['/goats/feed-records','.feed-deliveries'],['/goats/breeding','.breeding-records'],['/goats/weight-logs','.growth-grid'],['/Harvests','.harvest-lots']]){await go(path);await page.locator(selector).waitFor();checks.push(`${path} has its dedicated prototype workspace`);}
 await go('/WorkerAttendance');await page.locator('.roster-list > article').first().waitFor();
 assert.equal(await page.getByLabel('Choose date',{exact:true}).inputValue(),'2026-10-02');
 assert.equal(await page.locator('.roster-list > article').count(),25);
 assert.match(await page.locator('.attendance-summary').innerText(),/28\s+present\s+1\s+absent\s+1\s+other statuses/);
 assert.match(await page.locator('.roster-list > article').first().innerText(),/Sample Worker 01[\s\S]*08:00/);
 assert.ok(await page.locator('.roster-list > article').first().evaluate(el=>el.getBoundingClientRect().height<110),'Desktop roster must stay compact');
 await page.getByRole('button',{name:'Next page',exact:true}).click();assert.equal(await page.locator('.roster-list > article').count(),5);
 await page.getByLabel('Choose date',{exact:true}).fill('2026-10-01');assert.equal(await page.locator('.roster-list > article').count(),1);assert.match(await page.locator('.attendance-summary').innerText(),/0\s+present\s+1\s+absent/);
 await page.getByRole('button',{name:'View entry',exact:true}).click();await page.getByRole('dialog',{name:'Attendance details',exact:true}).waitFor();assert.match(await page.getByRole('dialog').innerText(),/Sample Worker 01/);await page.getByRole('button',{name:'Close Attendance details',exact:true}).click();
 await page.getByRole('dialog',{name:'Attendance details',exact:true}).waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Mark daily sheet',exact:true}).click();await page.getByRole('dialog',{name:'Daily Attendance Sheet',exact:true}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Daily Attendance Sheet',exact:true}).getByLabel('Attendance Date',{exact:false}).inputValue(),'2026-10-01');await page.getByRole('button',{name:'Close Daily Attendance Sheet',exact:true}).click();
 await page.getByLabel('Choose date',{exact:true}).fill('2026-10-03');await page.getByRole('heading',{name:'No entries for this date',exact:true}).waitFor();
 await page.getByRole('button',{name:'Table view',exact:true}).click();assert.equal(await page.getByRole('row').count(),26);await page.getByRole('columnheader',{name:'Worker',exact:true}).waitFor();
 checks.push('Compact daily attendance roster, full-day totals across pagination, dates, empty day, entry details, daily sheet date and historical table');
 await go('/poultry/daily-logs');await page.locator('.production-strip').waitFor();assert.match(await page.locator('.production-strip').innerText(),/660/);assert.equal(await page.locator('.production-metrics').count(),2);assert.match(await page.locator('.production-days').innerText(),/340[\s\S]*40 kg/);
 checks.push('Poultry production totals, dated egg chart and compact recorded flock metrics');
 await go('/Settings');await page.getByLabel('Farm name',{exact:true}).fill('Sample North Farm');await page.getByRole('button',{name:'Discard',exact:true}).click();assert.equal(await page.getByLabel('Farm name',{exact:true}).inputValue(),'Tanner Greenhouse');
 await page.getByLabel('Farm name',{exact:true}).fill('Sample North Farm');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.reload();assert.equal(await page.getByLabel('Farm name',{exact:true}).inputValue(),'Sample North Farm');assert.match(await page.locator('.sidebar-profile').innerText(),/Sample North Farm/);
 for(const label of ['Location / region','Workspace timezone','Reporting currency','Weight unit','Area unit'])assert.equal(await page.getByLabel(label,{exact:true}).evaluate(el=>el.tagName),'SELECT',`${label} must be a dropdown`);
 await page.getByLabel('Location / region',{exact:true}).selectOption('Ghana');await page.getByLabel('Reporting currency',{exact:true}).selectOption('USD');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.getByRole('status').filter({hasText:'Changes saved on this device.'}).waitFor();await page.reload();
 assert.equal(await page.getByLabel('Location / region',{exact:true}).inputValue(),'Ghana');assert.equal(await page.getByLabel('Reporting currency',{exact:true}).inputValue(),'USD');assert.match(await page.locator('.sidebar-profile').innerText(),/Ghana/);
 await page.getByRole('button',{name:/Account menu for/}).click();await page.getByRole('button',{name:/Display currency: US Dollar/}).waitFor();await page.keyboard.press('Escape');
 await page.getByLabel('Reporting currency',{exact:true}).selectOption('NGN');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 checks.push('Regional controls are dropdowns; country and reporting currency persist and currency is connected to the account menu');
 await page.getByRole('button',{name:'Appearance',exact:true}).click();
 const isDark=()=>page.locator('html').evaluate(el=>el.classList.contains('dark'));
 await page.getByRole('radio',{name:/Evening/}).check();assert.ok(await isDark(),'Theme previews before saving');
 await page.getByRole('button',{name:'Use light appearance',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('tanner-appearance')),'light','Preview must not persist');
 await page.getByRole('button',{name:'Discard',exact:true}).click();assert.equal(await isDark(),false,'Discard restores saved theme');
 await page.getByRole('radio',{name:/Evening/}).check();await go('/Inventory');assert.equal(await isDark(),false,'Leaving settings restores the saved theme');
 await go('/Settings');await page.getByRole('button',{name:'Appearance',exact:true}).click();await page.getByRole('radio',{name:/Evening/}).check();
 await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.reload();assert.ok(await isDark(),'Saved theme survives reload');
 await page.getByRole('button',{name:'Appearance',exact:true}).click();await page.getByRole('radio',{name:/Daylight/}).check();assert.equal(await isDark(),false);await page.getByRole('button',{name:'Discard',exact:true}).click();assert.ok(await isDark(),'Discard also restores saved dark theme');
 for(const path of ['/Inventory','/CropCycles','/Settings']){
  await go(path);if(path==='/Settings')await page.getByRole('button',{name:'Appearance',exact:true}).click();
  const spacing=await page.locator('select:visible').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el);return {padding:s.paddingRight,position:s.backgroundPosition,arrow:s.backgroundImage,appearance:s.appearance};}));
  assert.ok(spacing.length,`Dropdowns present on ${path}`);
  for(const style of spacing){assert.equal(style.padding,'40px');assert.match(style.position,/12px/);assert.notEqual(style.arrow,'none');assert.equal(style.appearance,'none');}
 }
 checks.push('Immediate theme preview, save/reload, discard in both themes, navigation cleanup and dropdown arrow insets');

 const readingSize=page.getByLabel('Reading size',{exact:true});
 const fontSize=()=>readingSize.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
 const standardSize=await fontSize();
 await readingSize.selectOption('Large');assert.ok(await fontSize()>standardSize,'Reading size visibly increases before saving');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tanner-workspace-preferences')).textSize),'Standard','Reading preview does not persist');
 await page.getByRole('button',{name:'Discard',exact:true}).click();assert.equal(await fontSize(),standardSize,'Discard restores standard reading size');
 await readingSize.selectOption('Large');await page.locator('aside a[href="/Inventory"]').first().click();await page.locator('main h1').waitFor();assert.equal(await page.locator('html').getAttribute('data-reading-size'),'Standard','Leaving Settings restores saved reading size');
 await go('/Settings');await page.getByRole('button',{name:'Appearance',exact:true}).click();await readingSize.selectOption('Large');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.reload();
 await page.getByRole('button',{name:'Appearance',exact:true}).click();assert.equal(await readingSize.inputValue(),'Large');assert.ok(await fontSize()>standardSize,'Saved large reading size survives reload');
 await readingSize.selectOption('Standard');assert.equal(await fontSize(),standardSize,'Standard also previews immediately');await page.getByRole('button',{name:'Discard',exact:true}).click();assert.ok(await fontSize()>standardSize,'Discard restores saved large reading size');
 checks.push('Reading size previews visually before saving, discards in both directions, restores on navigation and persists after save/reload');
 await page.getByRole('button',{name:'Record defaults',exact:true}).click();await page.getByLabel('Record layout',{exact:true}).selectOption('Table');await page.getByRole('button',{name:'Save changes',exact:true}).click();await go('/Inventory');await page.getByRole('columnheader',{name:/In stock/}).waitFor();
 checks.push('Settings tabs, discard, persisted farm identity, shared appearance and record-layout default');
 // Restore defaults in this isolated browser context before taking review images.
 await page.evaluate(()=>{localStorage.removeItem('tanner-workspace-preferences');localStorage.setItem('tanner-appearance','light');});
 for(const path of ['/Inventory','/CropCycles','/NurseryBatches','/Settings','/Sales','/goats/feed-records','/WorkerAttendance','/poultry/daily-logs']){await go(path);await page.screenshot({path:`${root}/${path.replaceAll('/','-')}.png`});}
 await page.setViewportSize({width:390,height:844});for(const path of ['/Inventory','/CropCycles','/NurseryBatches','/Settings','/WorkerAttendance','/poultry/daily-logs']){await go(path);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${root}/mobile${path.replaceAll('/','-')}.png`});}
 assert.deepEqual(errors,[]);await fs.writeFile(`${root}/report.json`,JSON.stringify({checks,runtimeErrors:errors},null,2));console.log(JSON.stringify({checks:checks.length,runtimeErrors:errors,dir:root}));
}finally{await browser?.close();server.kill();}
