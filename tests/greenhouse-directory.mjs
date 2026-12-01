import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi, entities } from './ui-fixtures.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','55449','--strictPort'],{stdio:'ignore'});
let browser;
try {
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:55449')).ok)break;}catch{}await delay(100);}
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('tgh_auth_token','fixture-token'));
  await page.route(url=>url.pathname.startsWith('/api/'),route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()==='GET'&&path.includes('/entities/Incident'))return route.fulfill({json:[...entities.Incident,{id:'high',greenhouse_ids:['gh2'],severity:'high',status:'open'}]});
    if(route.request().method()==='GET'&&path.includes('/entities/HarvestRecord'))return route.fulfill({json:Array.from({length:8},(_,i)=>({...entities.HarvestRecord[0],id:`harvest${i}`,date:`2026-${String(i+3).padStart(2,'0')}-15`,kg_harvested:700+i*300,grade_lines:[]}))});
    if(route.request().method()==='GET'&&path.includes('/entities/SalesRecord'))return route.fulfill({json:Array.from({length:8},(_,i)=>({id:`sale${i}`,greenhouse_id:'gh1',date:`2026-${String(i+1).padStart(2,'0')}-15`,revenue:1000000+i*100000,kg_sold:1000,price_per_kg:1000+i*100,payment_status:'paid'}))});
    return mockApi(route);
  });
  await fs.mkdir('/tmp/tanner-greenhouse-fix',{recursive:true});
  await page.goto('http://127.0.0.1:55449/Greenhouses');
  const first=page.getByRole('article',{name:'GH-01',exact:true}),second=page.getByRole('article',{name:'GH-02',exact:true});
  await first.waitFor();
  assert.equal(await first.getAttribute('data-tone'),'warning');
  assert.equal(await second.getAttribute('data-tone'),'danger');
  await page.getByRole('group',{name:'Greenhouse color legend'}).waitFor();
  await first.getByRole('button',{name:'Open actions for GH-01'}).click();
  await page.getByRole('menuitem',{name:/Edit/}).click();
  await page.getByRole('dialog',{name:'Edit Greenhouse'}).waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.screenshot({path:'/tmp/tanner-greenhouse-fix/directory.png',fullPage:true});
  await first.getByRole('button',{name:'Open GH-01 details'}).click();
  const chart=page.getByRole('img',{name:/Monthly revenue/});await chart.waitFor();
  await chart.locator('.recharts-yAxis').waitFor();
  assert.equal(await chart.locator('.recharts-label').count(),0,'No colliding rotated axis titles');
  assert.match((await chart.locator('.recharts-yAxis').textContent()),/M|k/i,'Compact large-number ticks');
  for(const theme of ['light','dark'])for(const width of [1440,390]){
    await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.dataset.readingSize='Large';},theme);
    await page.setViewportSize({width,height:1000});await delay(1000);
    assert.ok(await chart.locator('svg.recharts-surface').evaluate(el=>el.getBoundingClientRect().width<=el.closest('[role=img]').getBoundingClientRect().width+1),'Chart SVG fits container');
    const ticks=await chart.locator('.recharts-xAxis .recharts-cartesian-axis-tick').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {x:b.x,right:b.right};}));
    for(let i=1;i<ticks.length;i++)assert.ok(ticks[i].x>=ticks[i-1].right,`Month labels overlap at ${width}`);
    assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth),'No horizontal page overflow');
    await chart.screenshot({path:`/tmp/tanner-greenhouse-fix/revenue-${theme}-${width}.png`});
  }
  await page.goto('http://127.0.0.1:55449/Harvests');
  const harvest=page.getByRole('img',{name:/Monthly harvest volume/});await harvest.waitFor();
  for(const theme of ['light','dark'])for(const width of [1440,390]){
    await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.dataset.readingSize='Large';},theme);
    await page.setViewportSize({width,height:1000});await delay(1000);
    assert.equal(await harvest.locator('.recharts-label').count(),0);
    assert.equal(await harvest.locator('.recharts-cartesian-grid-vertical line').count(),0);
    const ticks=await harvest.locator('.recharts-xAxis .recharts-cartesian-axis-tick').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {x:b.x,right:b.right};}));
    for(let i=1;i<ticks.length;i++)assert.ok(ticks[i].x>=ticks[i-1].right,'Harvest month labels must not overlap');
    assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth),'Harvest page fits viewport');
    assert.ok(await harvest.locator('svg.recharts-surface').evaluate(el=>el.getBoundingClientRect().width<=el.closest('[role=img]').getBoundingClientRect().width+1),'Harvest SVG fits chart');
    await harvest.screenshot({path:`/tmp/tanner-greenhouse-fix/harvest-${theme}-${width}.png`});
  }
  await harvest.locator('..').locator('summary').click();
  await page.getByRole('region',{name:'Monthly harvest volume data table'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Passed: directory severity/shared-house colors, legend, edit, detail navigation; revenue compact ticks/no overlap, mobile/desktop Large text and both themes; harvest chart axes/grid/mobile sizing and exact-value table.');
}finally{await browser?.close();server.kill('SIGTERM');}
