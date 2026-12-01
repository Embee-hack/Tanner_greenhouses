import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55454','--strictPort'],{stdio:'ignore'});
const logs=Array.from({length:40},(_,i)=>({id:`journal-${i}`,greenhouse_id:i%2?'gh1':'gh2',log_date:i<30?'2026-10-27':`2026-10-${String(26-Math.floor((i-30)/2)).padStart(2,'0')}`,irrigation_intervals:i===0?null:3,irrigation_minutes_per_interval:30,fertilizer_name:i===0?null:'Sample nutrition',spray_products:i===1?[{product_name:'Sample spray',dosage:10,unit:'ml'}]:[]}));
let browser;const errors=[];
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55454')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await page.route(url=>url.pathname.startsWith('/api/'),route=>{
  if(route.request().method()==='GET'&&new URL(route.request().url()).pathname==='/api/entities/GreenhouseDailyLog')return route.fulfill({json:logs});return mockApi(route);
 });
 await page.goto('http://127.0.0.1:55454/GreenhouseDailyLogs');await page.locator('.journal-day').first().waitFor();
 assert.equal(await page.locator('.journal-day').count(),3);
 const today=page.getByRole('region',{name:'Journal for 27th October 2026',exact:true});
 assert.equal(await today.locator('.journal-entry').count(),30,'Never split a date at the old 25-record boundary');
 assert.equal(await today.locator('time').count(),1,'Date appears once');
 await today.getByText('No care details recorded',{exact:true}).waitFor();await today.getByText('Sample spray 10 ml',{exact:true}).waitFor();
 const entry=today.locator('.journal-entry').nth(1);await entry.click({position:{x:10,y:10}});await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Greenhouse Daily Log'}).waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await entry.locator('.journal-entry-open').focus();await page.keyboard.press('Enter');await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('dialog',{name:'Edit Greenhouse Daily Log'}).waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await entry.locator('.wf-record-actions button').click();await page.getByRole('menu').waitFor();assert.equal(await page.getByRole('dialog').count(),0);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Next page',exact:true}).click();assert.equal(await page.locator('time[datetime="2026-10-27"]').count(),0);await page.getByRole('button',{name:'Previous page',exact:true}).click();
 await page.getByRole('combobox',{name:'Sort records'}).selectOption('old');assert.equal(await page.locator('.journal-day time').first().getAttribute('datetime'),'2026-10-22');
 await page.getByRole('combobox',{name:'Sort records'}).selectOption('default');
 await page.getByRole('textbox',{name:'Search records',exact:true}).fill('GH-01');assert.equal(await today.locator('.journal-entry').count(),15);await page.getByRole('textbox',{name:'Search records',exact:true}).fill('');
 await page.getByRole('combobox',{name:'Dates per page'}).selectOption('7');assert.equal(await page.locator('.journal-entry').count(),40);
 await page.getByRole('combobox',{name:'Dates per page'}).selectOption('3');
 await fs.mkdir('/tmp/tanner-journal',{recursive:true});
 for(const theme of ['light','dark'])for(const width of [1440,390]){
  await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.dataset.readingSize='Large';},theme);await page.setViewportSize({width,height:1000});await delay(200);
  assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth));
  if(width===1440)assert.ok(await entry.evaluate(el=>el.getBoundingClientRect().height<115),'Compact desktop row');
  await today.evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:`/tmp/tanner-journal/${theme}-${width}.png`});
 }
 await page.getByRole('button',{name:'Table view',exact:true}).click();assert.equal(await page.locator('.journal-day').count(),0);await page.getByRole('button',{name:'Workflow view',exact:true}).click();await page.locator('.journal-day').first().waitFor();
 assert.deepEqual(errors,[]);console.log('Passed: complete date grouping, counts, date pagination/order, search, click/keyboard/menu actions, table view and compact mobile/desktop Large text in both themes.');
}finally{await browser?.close();server.kill('SIGTERM');}
