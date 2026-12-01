import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55453','--strictPort'],{stdio:'ignore'});
let browser;const backgrounds=new Set(),checks=[];
const lum=c=>c.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55453')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await page.addInitScript(()=>{localStorage.setItem('tgh_auth_token','fixture-token');localStorage.setItem('tanner-workspace-preferences',JSON.stringify({textSize:'Large'}));});await fs.mkdir('/tmp/tanner-module-colors',{recursive:true});
 for(const [module,path] of [['greenhouse','/Dashboard'],['poultry','/poultry'],['goats','/goats']]){
  for(const theme of ['light','dark']){
   await page.goto('http://127.0.0.1:55453'+path);await page.locator('main h1').waitFor();await page.evaluate(theme=>document.documentElement.classList.toggle('dark',theme==='dark'),theme);
   assert.equal(await page.locator('html').getAttribute('data-farm-module'),module);
   const sidebar=page.locator('aside.app-sidebar');const bg=await sidebar.evaluate(el=>getComputedStyle(el).backgroundColor);if(theme==='light')backgrounds.add(bg);
   const fg=await sidebar.evaluate(el=>getComputedStyle(el).color);assert.ok(contrast(fg,bg)>=4.5);
   const active=await sidebar.locator('a[aria-current=page]').first().evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}));assert.ok(contrast(active.fg,active.bg)>=4.5);
   const action=page.locator('main .bg-primary').first();const colors=await action.evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}));assert.ok(contrast(colors.fg,colors.bg)>=4.5,module+' primary contrast');
   if(module!=='greenhouse'){
    const tile=page.locator('.livestock-tile.is-selected');await tile.waitFor();
    assert.equal(await tile.evaluate(el=>getComputedStyle(el).backgroundColor),await page.evaluate(()=>{const x=document.createElement('i');x.style.background='hsl(var(--accent))';document.body.append(x);const c=getComputedStyle(x).backgroundColor;x.remove();return c;}));
   }
   await page.screenshot({path:`/tmp/tanner-module-colors/${module}-${theme}.png`});
   await page.setViewportSize({width:390,height:900});await page.getByRole('button',{name:'Open navigation',exact:true}).click();
   const drawer=page.getByRole('dialog',{name:'Farm navigation'});await drawer.waitFor();assert.equal(await drawer.evaluate(el=>getComputedStyle(el).backgroundColor),bg);
   await drawer.screenshot({path:`/tmp/tanner-module-colors/${module}-${theme}-mobile.png`});await page.getByRole('button',{name:'Close navigation',exact:true}).click();await page.setViewportSize({width:1440,height:1000});
   checks.push(module+' '+theme);
  }
 }
 assert.equal(backgrounds.size,3,'Each workspace has its own sidebar color');
 for(const [module,path]of [['poultry','/poultry/daily-logs'],['goats','/goats/registry']]){await page.goto('http://127.0.0.1:55453'+path);await page.locator('main h1').waitFor();assert.equal(await page.locator('html').getAttribute('data-farm-module'),module);}
 await page.goto('http://127.0.0.1:55453/modules');await page.locator('main h1').waitFor();assert.equal(await page.locator('html').getAttribute('data-farm-module'),null,'Module colors cleaned up outside a workspace');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({themes:checks,distinctSidebars:backgrounds.size,subpages:'passed',runtimeErrors:errors}));
}finally{await browser?.close();server.kill('SIGTERM');}
