import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {mockApi} from './ui-fixtures.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55444','--strictPort'],{env:{...process.env,VITE_API_BASE_URL:''},stdio:'ignore'});
const luminance=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55444')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1366,height:900},timezoneId:'America/Los_Angeles'});
 await page.route(url=>url.pathname.startsWith('/api/'),mockApi);await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await page.clock.install({time:new Date('2026-10-25T23:30:00Z')});
 const go=async path=>{await page.goto('http://127.0.0.1:55444'+path);await page.waitForFunction(()=>document.querySelector('main')?.innerText.trim().length>30);await page.waitForTimeout(100);};
 await go('/GreenhouseDailyLogs');await page.getByRole('button',{name:'Add Daily Log',exact:true}).first().click();
 assert.equal(await page.getByRole('dialog').getByLabel('Log Date',{exact:false}).inputValue(),'2026-10-26');await page.keyboard.press('Escape');
 await go('/FarmCalendar');assert.equal(await page.locator('[aria-current=date]').getAttribute('aria-label'),'Monday 26th October 2026');
 await go('/Dashboard');const contrast=[];
 for(const theme of ['light','dark']){
  if(theme==='dark')await page.getByRole('button',{name:'Use dark appearance',exact:true}).click();
  const pairs=await page.evaluate(()=>[['foreground','background'],['muted-foreground','card'],['primary-foreground','primary'],['warning','card'],['danger','card'],['ring','card']].map(([fg,bg])=>{const el=document.createElement('span');el.style.color=`hsl(var(--${fg}))`;el.style.backgroundColor=`hsl(var(--${bg}))`;document.body.append(el);const s=getComputedStyle(el),pair={fg,bg,color:s.color,background:s.backgroundColor};el.remove();return pair;}));
  for(const pair of pairs){const value=ratio(pair.color,pair.background);contrast.push({theme,...pair,ratio:Number(value.toFixed(2))});assert.ok(value >= (['input','ring'].includes(pair.fg)?3:4.5),`${theme}: ${pair.fg} / ${pair.bg}: ${value}`);}
 }
 await page.route('**/api/fx*',route=>route.fulfill({status:503,json:{error:'Fixture rate unavailable'}}));
 await page.getByRole('button',{name:/Account menu for/}).click();
 await page.getByRole('button',{name:'Display currency: Nigerian Naira',exact:true}).click();await page.getByRole('menuitemradio',{name:/US Dollar/}).click();
 await page.getByText('Exchange rate unavailable',{exact:true}).waitFor();
 assert.ok(await page.getByRole('button',{name:'Display currency: Nigerian Naira',exact:true}).isVisible());
 await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'});await page.screenshot({path:'/tmp/tanner-ui-forms/1366-forced-colors.png'});
 await page.emulateMedia({reducedMotion:'no-preference',forcedColors:'none'});
 await go('/poultry');await page.getByRole('heading',{name:'Recent Health Alerts',exact:true}).locator('..').locator('..').getByText(/FL-001/).waitFor();
 await go('/goats');await page.getByRole('heading',{name:'Recent Health Alerts',exact:true}).locator('..').locator('..').getByText(/GT-001/).waitFor();
 await go('/Inventory');await page.getByRole('button',{name:/Adjust Stock/}).first().click();await page.getByRole('dialog',{name:/Adjust Stock/}).waitFor();await page.keyboard.press('Escape');
 await go('/Incidents');await page.getByRole('button',{name:'Review',exact:true}).first().click();await page.getByRole('dialog',{name:'Incident Details'}).waitFor();await page.keyboard.press('Escape');
 await go('/Workers');await page.getByRole('button',{name:/Sample worker/}).first().click();await page.getByRole('dialog',{name:'Worker Details'}).waitFor();await page.keyboard.press('Escape');
 await go('/GreenhouseDailyLogs');assert.ok(await page.locator('.journal-entry').count()<=25);await page.getByRole('button',{name:'Next page',exact:true}).click();assert.ok(await page.locator('.journal-entry').count()<=25);
 await go('/goats/registry');
 const actions=()=>page.getByRole('button',{name:'Actions for GT-001',exact:true});
 await actions().click();await page.getByRole('menuitem',{name:'Edit',exact:true}).click();
 assert.equal(await page.getByRole('dialog').getByLabel('Tag number',{exact:false}).inputValue(),'GT-001');
 await page.waitForFunction(()=>document.querySelector('[role=dialog]')?.contains(document.activeElement));
 await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.waitForFunction(()=>getComputedStyle(document.body).pointerEvents !== 'none');
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label') === 'Actions for GT-001');
 await actions().click();await page.getByRole('menuitem',{name:'Duplicate',exact:true}).click();
 assert.equal(await page.getByRole('dialog').getByLabel('Tag number',{exact:false}).inputValue(),'GT-001-COPY');await page.waitForFunction(()=>document.querySelector('[role=dialog]')?.contains(document.activeElement));await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label') === 'Actions for GT-001');
 await actions().click();await page.getByRole('menuitem',{name:'Delete',exact:true}).click();
 await page.getByRole('alertdialog').waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByRole('alertdialog').waitFor({state:'hidden'});
 const manager=await browser.newPage();await manager.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
 await manager.route(url=>url.pathname.startsWith('/api/'),route=>new URL(route.request().url()).pathname==='/api/auth/me'?route.fulfill({json:{id:'manager',full_name:'Demo manager',role:'farm_manager'}}):mockApi(route));
 for(const path of ['/Compare','/UserManagement','/ActivityLog','/Debts','/poultry/analytics','/goats/analytics']){await manager.goto('http://127.0.0.1:55444'+path);await manager.getByRole('heading',{name:'Access Restricted',exact:true}).waitFor();}
 await fs.writeFile('/tmp/tanner-ui-forms/quality.json',JSON.stringify({contrast,checks:['Lagos midnight with browser in Los Angeles','calendar today matches form date','light and dark core text contrast','reduced motion / forced colours preview','exchange failure keeps display currency', 'incident detail opens and cancels','stock adjustment opens and cancels','worker detail opens and cancels','25-row rendering and next page','health records remain visible in non-chart panels','edit prefill','duplicate stays a local draft with fresh tag','delete confirmation opens and cancels','manager restrictions on six admin routes']},null,2));
 console.log(JSON.stringify({checks:14,contrast,managerRoutes:6}));
}finally{await browser?.close();server.kill();}
