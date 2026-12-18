// Furina Mail — performance run on a real Roundcube with a large folder.
// Needs the fake server started with FAKEMAIL_BULK=3000 and mail_pagesize = 200.
// Run: ENGINES=chromium node tests/perf.mjs   → JSON summary on stdout
import { RC_URL, launch, login } from './lib.mjs';

const FOLDER = process.env.PERF_FOLDER || 'Bulk';
const engines = (process.env.ENGINES || 'chromium').split(',');
const label = process.env.LABEL || 'furina';

// Frame recorder: collects requestAnimationFrame intervals while `fn` runs.
async function frames(page, fn) {
  await page.evaluate(() => {
    window.__f = []; window.__lt = 0; let last = performance.now();
    window.__run = true;
    const tick = (t) => { window.__f.push(t - last); last = t; if (window.__run) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    try {
      window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt += e.duration; });
      window.__po.observe({ type: 'longtask', buffered: false });
    } catch (e) { window.__lt = null; }
  });
  const t0 = Date.now();
  await fn();
  const wall = Date.now() - t0;
  return page.evaluate((wall) => {
    window.__run = false; if (window.__po) window.__po.disconnect();
    const f = window.__f.slice(1).sort((a, b) => a - b);
    const q = (p) => f.length ? +f[Math.min(f.length - 1, Math.floor(p * f.length))].toFixed(1) : null;
    const over = f.filter((x) => x > 1000 / 60 * 1.5).length;
    return { wallMs: wall, frames: f.length, fps: +(f.length / (wall / 1000)).toFixed(1), p50: q(0.5), p95: q(0.95), max: q(0.999),
      jankPct: f.length ? +(100 * over / f.length).toFixed(1) : null, longTaskMs: window.__lt === null ? null : Math.round(window.__lt) };
  }, wall);
}

const out = { label, folder: FOLDER, results: {} };
for (const engine of engines) {
  const browser = await launch(engine);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const p = await ctx.newPage();
  const r = out.results[engine] = { version: browser.version() };
  await login(p);

  // 1. Open the large folder: time until 200 rows are in the list
  let t = Date.now();
  await p.goto(`${RC_URL}/?_task=mail&_mbox=${encodeURIComponent(FOLDER)}`);
  await p.waitForFunction(() => document.querySelectorAll('#messagelist tbody tr').length >= 150, null, { timeout: 60000 });
  r.openFolderMs = Date.now() - t;
  r.rows = await p.evaluate(() => document.querySelectorAll('#messagelist tbody tr').length);
  r.domNodes = await p.evaluate(() => document.getElementsByTagName('*').length);

  // 2. Scroll the list top → bottom → top with wheel steps
  await p.mouse.move(520, 500);
  r.scroll = await frames(p, async () => {
    for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 240); await p.waitForTimeout(16); }
    for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, -240); await p.waitForTimeout(16); }
  });

  // 3. Continuous operations: click a row, then 40 × ArrowDown (selection + preview load)
  await p.locator('#messagelist tbody tr').first().click();
  await p.waitForTimeout(500);
  r.keyboardSelect = await frames(p, async () => {
    for (let i = 0; i < 40; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(80); }
    await p.waitForTimeout(400);
  });
  r.highlightAligned = await p.evaluate(() => {
    const h = document.querySelector('.fm-row-highlight.is-on'), s = document.querySelector('#messagelist tr.selected');
    return !!h && !!s && Math.abs(h.getBoundingClientRect().top - s.getBoundingClientRect().top) < 1.5;
  });

  // 4. Theme switching: 10 toggles
  r.themeToggle = await frames(p, async () => {
    for (let i = 0; i < 10; i++) {
      const before = await p.evaluate(() => document.documentElement.classList.contains('dark-mode'));
      await p.locator('#taskmenu a.theme:visible').click();
      await p.waitForFunction((b) => document.documentElement.classList.contains('dark-mode') !== b, before, { timeout: 10000 });
      await p.waitForTimeout(450);
    }
  });

  // 5. Folder switching: INBOX ⇄ large folder, 5 times
  r.folderSwitch = await frames(p, async () => {
    for (let i = 0; i < 5; i++) {
      await p.evaluate(() => rcmail.list_mailbox('INBOX'));
      await p.waitForFunction(() => rcmail.env.mailbox === 'INBOX' && !rcmail.busy, null, { timeout: 30000 });
      await p.evaluate((f) => rcmail.list_mailbox(f), FOLDER);
      await p.waitForFunction(() => document.querySelectorAll('#messagelist tbody tr').length >= 150 && !rcmail.busy, null, { timeout: 60000 });
    }
  });

  r.jsHeapMB = await p.evaluate(() => performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null);
  await browser.close();
}
console.log(JSON.stringify(out, null, 2));
