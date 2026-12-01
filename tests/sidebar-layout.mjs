import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55452','--strictPort'],{stdio:'ignore'});
let browser;let checks=0;
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55452')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await page.addInitScript(()=>{localStorage.setItem('tgh_auth_token','fixture-token');localStorage.setItem('tanner-workspace-preferences',JSON.stringify({textSize:'Large'}));});
 await fs.mkdir('/tmp/tanner-sidebar',{recursive:true});
 for(const path of ['/Dashboard','/poultry','/goats'])for(const width of [1440,1024,390]){
  await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:55452'+path);await page.locator('main h1').waitFor();
  if(width<1024)await page.getByRole('button',{name:'Open navigation',exact:true}).click();
  const sidebar=page.locator('.app-sidebar:visible');await sidebar.waitFor();
  assert.ok(await sidebar.evaluate(el=>el.scrollWidth<=el.clientWidth));
  for(const selector of ['.tanner-brand small','.module-switcher-caption','.module-switcher-name'])assert.ok(await sidebar.locator(selector).evaluate(el=>el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).lineHeight)+1),selector+' stays on one line');
  assert.ok(await sidebar.locator('.sidebar-profile').evaluate(el=>el.getBoundingClientRect().height<170),'Footer is compact');
  assert.ok(await sidebar.locator('nav').evaluate(el=>el.clientHeight>=250),'Navigation retains useful scrolling space');
  assert.ok(await sidebar.locator('.sidebar-farm-name').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),'Keep Large text readable');
  await sidebar.getByRole('button',{name:/Switch farm section/}).click();await page.getByRole('menuitem',{name:/All farm sections/}).focus();await page.keyboard.press('Escape');await page.getByRole('menu').waitFor({state:'hidden'});
  if(width<1024&&!(await page.getByRole('button',{name:'Close navigation',exact:true}).count()))await page.getByRole('button',{name:'Open navigation',exact:true}).click();
  await sidebar.screenshot({path:`/tmp/tanner-sidebar/${path.slice(1)}-${width}.png`});
  checks++;
 }
 if(await page.getByRole('button',{name:'Close navigation',exact:true}).count())await page.getByRole('button',{name:'Close navigation',exact:true}).click();
 await page.setViewportSize({width:1440,height:900});
 await page.evaluate(()=>{localStorage.setItem('tanner-workspace-preferences',JSON.stringify({textSize:'Large',farmName:'Tanner Community Greenhouse and Nursery Farm',location:'Nigeria',timezone:'Africa/Lagos'}));});await page.reload();await page.locator('main h1').waitFor();
 assert.ok(await page.locator('.app-sidebar:visible').evaluate(el=>el.scrollWidth<=el.clientWidth),'Long farm name wraps inside sidebar');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({layouts:checks,longName:'passed',runtimeErrors:errors}));
}finally{await browser?.close();server.kill('SIGTERM');}
