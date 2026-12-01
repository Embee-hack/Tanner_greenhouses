// Check actual text scaling across the app using read-only fixture APIs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { mockApi, routes } from './ui-fixtures.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseUrl = process.env.UI_BASE_URL || 'http://127.0.0.1:55447';
const server = process.env.UI_BASE_URL ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '55447', '--strictPort'], { env: { ...process.env, VITE_API_BASE_URL: '' }, stdio: 'ignore' });
const dir = process.env.UI_READING_DIR || '/tmp/tanner-reading-size';
await fs.mkdir(dir, { recursive: true });
let browser;
const report = [], errors = [];
try {
  for (let i = 0; i < 100; i++) { try { if ((await fetch(baseUrl)).ok) break; } catch {} await delay(100); }
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.route(url => url.pathname.startsWith('/api/'), mockApi);
  await page.addInitScript(() => localStorage.setItem('tgh_auth_token', 'fixture-token'));
  page.on('pageerror', error => errors.push(error.message));
  const capture = (applyLarge = true) => page.evaluate(applyLarge => {
    document.documentElement.dataset.readingSize = 'Standard';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const elements = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode, el = node.parentElement;
      if (!node.textContent.trim() || !el || el.closest('script,style,#recharts_measurement_span') || !el.getBoundingClientRect().width || !el.getBoundingClientRect().height) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      elements.add(el);
    }
    window.readingSamples = [...elements].map(el => ({ el, size: parseFloat(getComputedStyle(el).fontSize), text: el.textContent.trim().slice(0, 70) }));
    if (applyLarge) document.documentElement.dataset.readingSize = 'Large';
  }, applyLarge);
  const compare = () => page.evaluate(() => {
    const samples = window.readingSamples.filter(({ el }) => el.isConnected);
    return { count: samples.length, mismatches: samples.filter(({ el, size }) => Math.abs(parseFloat(getComputedStyle(el).fontSize) - Math.max(size * 1.25, 16)) > 0.1).map(({ el, text, size }) => ({ tag: el.tagName, html: el.outerHTML.slice(0,500), parent: el.parentElement.outerHTML.slice(0,500), text, standard: size, large: getComputedStyle(el).fontSize })), overflow: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('main')].some(el=>el.scrollWidth>el.clientWidth) };
  });
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(baseUrl + '/Settings');
    await page.getByRole('button', { name: 'Appearance', exact: true }).click();
    const readingSize = page.getByLabel('Reading size', { exact: true });
    await readingSize.selectOption('Standard');
    await page.waitForTimeout(250);
    await capture(false);
    await page.screenshot({ path: `${dir}/appearance-${width}-standard.png` });
    await readingSize.selectOption('Large');
    await page.waitForTimeout(250);
    const appearance = await compare();
    report.push({ path: 'Appearance live selection', width, ...appearance });
    assert.deepEqual(appearance.mismatches, [], 'Every Appearance text must grow when selecting Large');
    assert.equal(appearance.overflow, false);
    await page.screenshot({ path: `${dir}/appearance-${width}-large.png` });
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    for (const path of (process.env.UI_ROUTES?.split(',') || routes)) {
      await page.goto(baseUrl + path);
      await page.locator('main h1').waitFor();
      await page.waitForTimeout(300);
      await capture();
      await page.waitForTimeout(250);
      const result = await compare();
      if (result.overflow) {
        await page.screenshot({ path: `${dir}/overflow.png` });
        result.overflowingElements = await page.evaluate(() => [...document.querySelectorAll('main *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => ({ tag: el.tagName, class: el.getAttribute('class'), text: el.textContent.slice(0, 100) })).slice(0, 20));
        console.log(JSON.stringify(result.overflowingElements));
      }
      report.push({ path, width, ...result });
      assert.ok(result.count > 5, `Expected visible text on ${path}`);
      assert.deepEqual(result.mismatches, [], `${path} at ${width}: some text did not scale`);
      assert.equal(result.overflow, false, `${path} at ${width}: large reading size overflows`);
    }
  }
  // Portalled menus and dialogs sit outside the app shell; they must scale too.
  await page.goto(baseUrl + '/Inventory');
  await page.getByRole('button', { name: 'Add Item', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await capture();
  await page.waitForTimeout(250);
  const dialog = await compare();
  assert.deepEqual(dialog.mismatches, []);
  report.push({ path: 'Inventory entry dialog', ...dialog });
  await page.getByRole('button', { name: /Close Add/ }).click();
  await page.getByRole('button', { name: /^Account menu for/ }).click();
  await page.getByRole('menu').waitFor();
  await capture();
  await page.waitForTimeout(250);
  const menu = await compare();
  assert.deepEqual(menu.mismatches, []);
  report.push({ path: 'Account menu', ...menu });
  assert.deepEqual(errors, []);
} finally {
  await fs.writeFile(`${dir}/report.json`, JSON.stringify({ report, errors }, null, 2));
  await browser?.close();
  server?.kill();
}
console.log(JSON.stringify({ checks: report.length, texts: report.reduce((sum, row) => sum + row.count, 0), errors, dir }));
