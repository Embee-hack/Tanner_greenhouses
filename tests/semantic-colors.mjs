// Semantic color, contrast, and portalled detail checks; API writes are blocked.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs/promises';
import { mockApi, entities } from './ui-fixtures.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55448','--strictPort'],{env:{...process.env,VITE_API_BASE_URL:''},stdio:'ignore'});
const dir='/tmp/tanner-semantic-colors';await fs.mkdir(dir,{recursive:true});
const records=Array.from({length:28},(_,i)=>({id:`case${i}`,worker_id:'worker1',date:'2026-10-26',category:'safety',title:`Sample issue ${i+1}`,description:'Check and follow up',severity:i===0?'high':i===1?'medium':i===2?'low':'critical',status:i===1?'investigating':i===2?'resolved':'open',surcharge_amount:i===0?2000:0,resolution_notes:i===2?'Reviewed and resolved':null}));
const checks=[],contrast=[],errors=[];
const luminance=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55448')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1080}});
 await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(url=>url.pathname.startsWith('/api/'),route=>{
  if(route.request().method()==='GET'&&new URL(route.request().url()).pathname==='/api/entities/WorkerGrievance')return route.fulfill({json:records});
  if(route.request().method()==='GET'&&new URL(route.request().url()).pathname==='/api/entities/InventoryItem')return route.fulfill({json:[...entities.InventoryItem,{id:'out',name:'Out of stock example',category:'pesticide',quantity_in_stock:0,unit:'L'}]});
  return mockApi(route);
 });
 const go=async path=>{await page.goto('http://127.0.0.1:55448'+path);await page.locator('main h1').waitFor();await page.waitForTimeout(150);};
 await go('/WorkerGrievances');await page.locator('.case-ticket').first().waitFor();
 assert.match(await page.locator('.triage-column.col-0 > h2').innerText(),/26/);
 assert.match(await page.locator('.triage-column.col-0 .triage-page-count').innerText(),/23 shown/);
 checks.push('Board counts show all filtered records and label page counts separately');
 for(const theme of ['light','dark']){
  if(theme==='dark')await page.getByRole('button',{name:'Use dark appearance',exact:true}).click();
  for(const [column,tone]of [[0,'danger'],[1,'info'],[2,'success']]){
   const colors=await page.locator(`.triage-column.col-${column} > h2`).evaluate(el=>({fg:getComputedStyle(el).color,bg:getComputedStyle(el).backgroundColor}));
   const value=ratio(colors.fg,colors.bg);assert.ok(value>=4.5,`${theme} ${tone} column contrast`);contrast.push({theme,element:`${tone} column`,ratio:value,...colors});
  }
  for(const badge of await page.locator('.status-badge').all()){
   const colors=await badge.evaluate(el=>({tone:el.dataset.tone,fg:getComputedStyle(el).color,bg:getComputedStyle(el).backgroundColor}));
   const value=ratio(colors.fg,colors.bg);assert.ok(value>=4.5,`${theme} ${colors.tone} badge contrast`);contrast.push({theme,element:'badge',ratio:value,...colors});
  }
  assert.equal(await page.getByText(/^high$/i).first().getAttribute('data-tone'),'danger');
  assert.equal(await page.getByText(/^medium$/i).first().getAttribute('data-tone'),'warning');
  assert.equal(await page.getByText(/^low$/i).first().getAttribute('data-tone'),'info');
  await page.screenshot({path:`${dir}/issues-${theme}.png`});
 }
 checks.push('High/critical red, medium yellow, low blue; column and badge contrast >= 4.5 in both themes');
 await page.getByRole('button',{name:'Use light appearance',exact:true}).click();
 await page.locator('.case-ticket').first().getByRole('button',{name:'Review',exact:true}).click();
 const details=page.getByRole('dialog',{name:'Worker issues details',exact:true});await details.waitFor();
 assert.equal(await details.locator('.record-info > dl').evaluate(el=>getComputedStyle(el).display),'grid');
 assert.ok(await details.locator('dt').first().evaluate(el=>parseFloat(getComputedStyle(el).marginBottom)>=6));
 await details.getByRole('button',{name:'Edit',exact:true}).waitFor();await details.getByRole('button',{name:'Delete',exact:true}).waitFor();
 assert.equal(await details.getByText(/^open$/i).getAttribute('data-tone'),'danger');
 await page.screenshot({path:`${dir}/issue-details.png`});
 await details.getByRole('button',{name:'Edit',exact:true}).click();
 const edit=page.getByRole('dialog',{name:'Edit Grievance',exact:true});await edit.waitFor();
 assert.equal(await edit.getByLabel('Issue / grievance',{exact:false}).inputValue(),'Sample issue 1');
 await edit.getByRole('button',{name:'Close Edit Grievance',exact:true}).click();
 checks.push('Portalled details have a spaced grid, red Open status, visible Edit/Delete and preserved edit prefill');
 await page.locator('.case-ticket').first().getByRole('button',{name:'Review',exact:true}).click();await details.getByRole('button',{name:'Delete',exact:true}).click();
 await page.getByRole('alertdialog').waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 checks.push('Visible Delete still opens the existing confirmation and can be cancelled');
 await go('/Inventory');await page.getByRole('heading',{name:'Restock before the next farm round.',exact:true}).waitFor();
 assert.equal(await page.getByText(/^out of stock$/i).getAttribute('data-tone'),'danger');
 assert.equal(await page.getByText(/^available$/i).getAttribute('data-tone'),'success');
 for(const reading of ['Standard','Large'])for(const width of [390,768,1440]){
  await page.evaluate(reading=>document.documentElement.dataset.readingSize=reading,reading);await page.setViewportSize({width,height:1080});
  const badges=await page.locator('.supply-picture .status-badge').evaluateAll(nodes=>nodes.map(el=>{const b=el.getBoundingClientRect(),p=el.closest('.supply-picture').getBoundingClientRect();return {fits:b.left>=p.left&&b.right<=p.right+.5&&b.bottom<=p.bottom+.5,contentFits:el.scrollWidth<=el.clientWidth};}));
  assert.ok(badges.length>0);for(const badge of badges)assert.ok(badge.fits&&badge.contentFits,`Stock badge fits illustration at ${width}, ${reading}`);
 }
 await page.setViewportSize({width:1440,height:1080});
 await page.screenshot({path:`${dir}/inventory.png`});checks.push('Inventory distinguishes out of stock red from available green');
 await go('/WorkerGrievances');await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.dataset.readingSize='Large');
 assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth));
 await page.locator('.case-ticket').first().getByRole('button',{name:'Review',exact:true}).click();await details.waitFor();
 assert.ok(await details.evaluate(el=>el.scrollWidth<=el.clientWidth));await page.screenshot({path:`${dir}/issue-details-mobile.png`});checks.push('Large reading size preserves mobile board and detail layout');
 assert.deepEqual(errors,[]);
}finally{await fs.writeFile(`${dir}/report.json`,JSON.stringify({checks,contrast,errors},null,2));await browser?.close();server.kill();}
console.log(JSON.stringify({checks:checks.length,contrastSamples:contrast.length,errors,dir}));
