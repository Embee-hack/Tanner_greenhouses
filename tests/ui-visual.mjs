import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi, routes } from './ui-fixtures.mjs';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const phase=process.env.UI_PHASE||'after', dir=`/tmp/tanner-ui-${phase}`;
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55442','--strictPort'],{env:{...process.env,VITE_API_BASE_URL:''},stdio:'ignore',cwd:process.env.UI_BASELINE_ROOT || process.cwd()});
let browser;
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55442')).ok)break;}catch{}await delay(100);}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 // Intercept every API host, including any configured production URL. Fixtures
 // block mutations; no seed, reset, login, write or migration reaches a live API.
 await page.route(url=>url.pathname.startsWith('/api/'),mockApi);
 await page.addInitScript(()=>{localStorage.setItem('tgh_auth_token','fixture-token');sessionStorage.clear();});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const report=[];
 for(const [width,height]of [[390,844],[768,1024],[1366,900],[1920,1027]]){
  await page.setViewportSize({width,height});
  for(const path of (process.env.UI_ROUTES ? process.env.UI_ROUTES.split(',') : routes).filter(path=>phase !== 'before' || !path.toLowerCase().includes('debts'))){
   const slug=path.replace(/[^a-z0-9]/gi,'-');
   await page.goto('http://127.0.0.1:55442'+path);await page.waitForFunction(()=>document.querySelector('main')?.innerText.trim().length > 30);await page.waitForTimeout(150);
   const snapshot=await page.evaluate(()=>({headings:[...document.querySelectorAll('h1,h2')].map(n=>n.textContent),overflow:document.documentElement.scrollWidth>innerWidth,errors:[...document.querySelectorAll('[role=alert]')].map(n=>n.textContent)}));
   await page.screenshot({path:`${dir}/${width}${slug}.png`});
   report.push({path,width,...snapshot});
  }
 }
 if(phase === 'after' && report.some(r=>!r.headings.length || r.errors.length || r.overflow)) throw new Error('Inspect route report: missing headings, error banners, or overflow');
 if(errors.length) throw new Error(`UI runtime errors: ${[...new Set(errors)].join('; ')}`);
 const previous = process.env.UI_ROUTES ? JSON.parse(await fs.readFile(`${dir}/report.json`, 'utf8')).report : [];
 const merged = [...previous.filter(old=>!report.some(row=>row.path===old.path && row.width===old.width)),...report];
 await fs.writeFile(`${dir}/report.json`,JSON.stringify({report:merged,runtimeErrors:[...new Set(errors)]},null,2));
 console.log(JSON.stringify({phase,routes:routes.length,screenshots:report.length,overflow:report.filter(r=>r.overflow).map(r=>`${r.width} ${r.path}`),runtimeErrors:[...new Set(errors)],dir}));
}finally{await browser?.close();server.kill();}
