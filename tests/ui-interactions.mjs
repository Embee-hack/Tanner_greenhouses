import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { mockApi } from './ui-fixtures.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir='/tmp/tanner-ui-forms';await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55443','--strictPort'],{env:{...process.env,VITE_API_BASE_URL:''},stdio:'ignore'});
const forms=[['/Greenhouses','Add Greenhouse'],['/Greenhouses','Manage Blocks'],['/GreenhouseDailyLogs','Add Daily Log'],['/CropCycles','New Cycle'],['/CropCycles','Manage Crops'],['/Harvests','Log Harvest & Sale'],['/Harvests','Manage Grades'],['/Inventory','Add Item'],['/NurseryBatches','Add Batch'],['/NurseryDailyLogs','Add Daily Log'],['/Incidents','Log Incident'],['/Treatments','Log Response'],['/Workers','Add Worker'],['/Workers','Manage Roles'],['/WorkerAttendance','Add Attendance'],['/WorkerAttendance','Daily Sheet'],['/WorkerGrievances','Log Grievance'],['/FarmCalendar','Add Event'],['/UserManagement','Create User'],['/Sales','Record Sale'],['/Expenses','Add Expense'],['/Debts','Add debt'],['/poultry/houses','Add Poultry House'],['/poultry/flocks','Add Flock'],['/poultry/daily-logs','Add Daily Log'],['/poultry/feed-records','Add Feed'],['/poultry/health-records','Add Health'],['/poultry/workers','Add Worker'],['/poultry/sales','Add Sale'],['/poultry/expenses','Add Expense'],['/goats/pens','Add Pen'],['/goats/registry','Add Goat'],['/goats/breeding','Add Breeding'],['/goats/health-records','Add Health'],['/goats/weight-logs','Add Weight'],['/goats/feed-records','Add Pen Feed'],['/goats/workers','Add Worker'],['/goats/sales','Add Sale'],['/goats/expenses','Add Expense']];
let browser;
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55443')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 const results=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 const goto=async path=>{await page.goto('http://127.0.0.1:55443'+path);await page.waitForFunction(()=>document.querySelector('main')?.innerText.trim().length>30);await page.waitForTimeout(80);};
 for(const [path,name] of forms){
  await goto(path);const trigger=page.locator('main').getByRole('button',{name:new RegExp(name,'i')}).first();
  if(!await trigger.count()){results.push({path,action:name,status:'action-name-needs-mapping'});continue;}
  await trigger.click();const dialog=page.getByRole('dialog');
  try{await dialog.waitFor({timeout:2500});}catch{results.push({path,action:name,status:'dialog-not-open'});continue;}
  assert.equal(await dialog.getAttribute('aria-modal'),'true');
  await dialog.locator('details').evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
  const findings=await dialog.evaluate(root=>{
   const visible=el=>el.getBoundingClientRect().height>0 && getComputedStyle(el).visibility!=='hidden';
   const name=el=>el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby')||'').split(' ').map(id=>document.getElementById(id)?.textContent||'').join(' ').trim() || [...(el.labels||[])].map(l=>l.textContent).join(' ').trim() || el.getAttribute('title') || (el.tagName==='BUTTON'?el.textContent.trim():'');
   return {unnamedFields:[...root.querySelectorAll('input:not([type=hidden]),textarea,select,[role=combobox]')].filter(visible).filter(el=>!name(el)).map(el=>({tag:el.tagName,placeholder:el.getAttribute('placeholder'),type:el.getAttribute('type')})),unnamedButtons:[...root.querySelectorAll('button')].filter(visible).filter(el=>!name(el)).map(el=>el.outerHTML.slice(0,240)),overflow:root.scrollWidth>root.clientWidth};
  });
  await page.screenshot({path:`${dir}/1366-${path.replaceAll('/','-')}-${name.replaceAll(' ','-')}.png`});
  await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(root=>root.contains(document.activeElement)));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await page.waitForTimeout(50);
  const restored=await trigger.evaluate(el=>document.activeElement===el);
  results.push({path,action:name,status:'checked',focusRestored:restored,...findings});
 }
 await fs.writeFile(`${dir}/form-inventory.json`,JSON.stringify(results,null,2));
 // Native required semantics, retained input, and duplicate-submit protection.
 await goto('/goats/registry');await page.getByRole('button',{name:'Add Goat',exact:true}).click();
 const goat=page.getByRole('dialog',{name:'Add Goat',exact:true});
 assert.equal(await goat.getByLabel('Tag number',{exact:false}).getAttribute('aria-required'),'true');
 await goat.getByRole('button',{name:'Add Goat',exact:true}).click();
 await goat.getByText('Tag number is required',{exact:true}).waitFor();
 assert.equal(await goat.getByLabel('Tag number',{exact:false}).getAttribute('aria-invalid'),'true');
 await goat.getByLabel('Tag number',{exact:false}).fill('GT-TEST');await goat.getByLabel('Breed',{exact:false}).fill('Test breed');
 let writes=0;await page.route('**/api/goats/registry',async route=>{if(route.request().method()==='POST'){writes++;await delay(300);return route.fulfill({status:409,json:{error:'Fixture rejection: tag already exists'}});}return mockApi(route);});
 await goat.getByRole('button',{name:'Add Goat',exact:true}).click();
 await goat.getByRole('button',{name:'Saving…',exact:true}).waitFor();
 await page.keyboard.press('Enter');await goat.getByText('Fixture rejection: tag already exists',{exact:true}).waitFor();
 assert.equal(writes,1);assert.equal(await goat.getByLabel('Tag number',{exact:false}).inputValue(),'GT-TEST');
 await page.keyboard.press('Escape');
 // Responsive dialogs and navigation, plus effective 200% desktop zoom.
 for(const [width,height] of [[390,844],[768,1024],[683,450]]){
  await page.setViewportSize({width,height});await goto('/GreenhouseDailyLogs');
  await page.getByRole('button',{name:'Add Daily Log',exact:true}).first().click();const dlg=page.getByRole('dialog');
  await dlg.getByText('Spraying Activity',{exact:true}).click();await dlg.getByRole('button',{name:/Add.*Product/i}).click();
  await page.screenshot({path:`${dir}/${width}-daily-log.png`});
  assert.ok(await dlg.evaluate(el=>el.scrollWidth<=el.clientWidth));
  for(let i=0;i<20;i++){await page.keyboard.press('Tab');assert.ok(await dlg.evaluate(el=>el.contains(document.activeElement)));}
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'Open navigation',exact:true}).click();
  await page.getByRole('dialog',{name:'Farm navigation'}).getByRole('button',{name:/Switch farm section/}).click();await page.getByRole('menuitem',{name:/Poultry/}).click();
  await page.getByRole('heading',{name:'Poultry overview'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.setViewportSize({width:1366,height:900});await goto('/Dashboard');
 await page.getByRole('button',{name:'Use dark appearance',exact:true}).click();
 assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('dark')));
 await page.screenshot({path:`${dir}/1366-dashboard-dark.png`});
 await page.getByRole('button',{name:'Use light appearance',exact:true}).click();
 assert.deepEqual(errors,[]);
 await fs.writeFile(`${dir}/report.json`,JSON.stringify({forms:results,runtimeErrors:errors,checks:['required fields','validation errors','retained rejected input','single submit','dialog focus trap and Escape','focus restoration','multi-product spray','mobile navigation','module switching','effective 200% viewport','appearance']},null,2));
 assert.ok(results.every(r=>r.status==='checked' && !r.unnamedFields.length && !r.unnamedButtons.length && !r.overflow && r.focusRestored), 'Inspect the form report for accessibility or mapping findings');
 console.log(JSON.stringify({forms:results.length,unmapped:results.filter(r=>r.status!=='checked'),findings:results.filter(r=>r.status==='checked'&&(r.unnamedFields.length||r.unnamedButtons.length||r.overflow||!r.focusRestored)),dir}));
}finally{await browser?.close();server.kill();}
