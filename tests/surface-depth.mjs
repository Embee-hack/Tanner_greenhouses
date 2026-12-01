import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55450','--strictPort'],{stdio:'ignore'});
let browser;
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55450')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1080}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await fs.mkdir('/tmp/tanner-surfaces',{recursive:true});
 for(const path of ['/Dashboard','/Greenhouses','/GreenhouseDailyLogs','/Inventory','/Settings','/poultry','/goats','/Debts']){
  await page.goto('http://127.0.0.1:55450'+path);await page.locator('main h1').waitFor();await delay(250);
  const raised=await page.locator('main').evaluate(el=>[...el.querySelectorAll('div,article,section,aside')].some(node=>getComputedStyle(node).boxShadow!=='none'));
  assert.ok(raised,`${path} uses elevated surfaces`);
 }
 await page.goto('http://127.0.0.1:55450/GreenhouseDailyLogs');
 await page.locator('.journal-entry').first().getByRole('button',{name:'Full entry'}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Edit Greenhouse Daily Log'});await dialog.waitFor();
 for(const theme of ['light','dark'])for(const width of [1440,390]){
  await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.dataset.readingSize='Large';},theme);await page.setViewportSize({width,height:1000});
  const surfaces=await dialog.locator('details').evaluateAll(nodes=>nodes.map(el=>({shadow:getComputedStyle(el).boxShadow,border:getComputedStyle(el).borderTopColor})));
  assert.ok(surfaces.length>=3);for(const item of surfaces){assert.notEqual(item.shadow,'none');assert.match(item.border,/rgba\(.+, 0\)/);}
  const field=dialog.locator('input').first();await field.focus();
  const control=await field.evaluate(el=>({shadow:getComputedStyle(el).boxShadow,border:getComputedStyle(el).borderTopColor,outline:getComputedStyle(el).outlineWidth}));
  assert.notEqual(control.shadow,'none');assert.match(control.border,/rgba\(.+, 0\)/);assert.ok(parseFloat(control.outline)>=2,'Keyboard focus remains clear');
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),'Dialog fits viewport');
  await dialog.screenshot({path:`/tmp/tanner-surfaces/daily-log-${theme}-${width}.png`});
 }
 assert.deepEqual(errors,[]);console.log('Passed: elevated surfaces across eight routes and three modules; portalled daily-log sections/fields use shadows, clear focus, no overflow in both themes at mobile/desktop Large text.');
} finally {await browser?.close();server.kill('SIGTERM');}
