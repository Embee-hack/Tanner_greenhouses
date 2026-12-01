import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55451','--strictPort'],{stdio:'ignore'});
let browser;const checks=[];
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55451')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});
 await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await fs.mkdir('/tmp/tanner-report-placement',{recursive:true});
 for(const path of ['CropCycles','NurseryBatches','NurseryDailyLogs','GreenhouseDailyLogs','Incidents','WorkerAttendance','WorkerGrievances','Sales','Expenses']){
  await page.goto('http://127.0.0.1:55451/'+path);await page.locator('main h1').waitFor();
  const summary=page.getByRole('region',{name:'Summary and filters',exact:true});await summary.waitFor();
  const workspace=page.locator('.workflow-page').first();await workspace.waitFor();
  assert.ok(await summary.evaluate((el,workspace)=>Boolean(el.compareDocumentPosition(workspace)&Node.DOCUMENT_POSITION_FOLLOWING),await workspace.elementHandle()),path+' summary precedes records');
  assert.equal(await summary.locator('xpath=ancestor::details').count(),0,path+' summary is not collapsed');
  assert.equal(await page.locator('details.advanced-record-controls').count(),0);
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});await page.evaluate(()=>document.documentElement.dataset.readingSize='Large');await delay(200);
   assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth),path+' fits at '+width);
  }
  if(path==='CropCycles'){
   await summary.getByText('Active Cycles',{exact:true}).waitFor();await summary.screenshot({path:'/tmp/tanner-report-placement/cycles-mobile.png'});
  }
  if(path==='Sales'||path==='Expenses')await page.getByRole('heading',{name:path==='Sales'?'Daily grouped sales report':'Daily grouped expense report',exact:true}).waitFor();
  checks.push(path);
 }
 await page.goto('http://127.0.0.1:55451/GreenhouseDailyLogs');
 const from=page.getByRole('region',{name:'Summary and filters'}).getByLabel('From Date');await from.fill('2027-01-01');await delay(200);
 assert.equal(await page.locator('.journal-entry').count(),0,'Date filter still affects records');await from.fill('');await page.locator('.journal-entry').first().waitFor();
 assert.deepEqual(errors,[]);console.log(JSON.stringify({pages:checks,dateFilter:'passed',runtimeErrors:errors}));
} finally {await browser?.close();server.kill('SIGTERM');}
