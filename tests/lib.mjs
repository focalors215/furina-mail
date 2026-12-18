// Shared helpers for the browser tests. Needs a running local Roundcube with the
// furina skin and the fake mail server (see tests/README.md).
import { existsSync } from 'node:fs';

export const RC_URL = process.env.RC_URL || 'http://127.0.0.1:8090';
// Fixture account of tools/test-env/fakemail.py (any user name, password "test").
export const RC_USER = process.env.RC_USER || 'furina@example.com';
export const RC_PASS = process.env.RC_PASS || 'test';

let pw;
export async function playwright() {
  if (!pw) pw = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  return pw.default || pw;
}

export async function launch(engine) {
  const p = await playwright();
  if (engine === 'webkit') return p.webkit.launch();
  const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
  return p.chromium.launch(chrome ? { executablePath: chrome } : {});
}

/** Collects page errors and console errors (expected 401s from failed logins are ignored). */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/401|Unauthorized/.test(m.text())) errors.push('console: ' + m.text());
  });
  return errors;
}

export async function login(page, { user = RC_USER, pass = RC_PASS } = {}) {
  await page.goto(RC_URL + '/?_task=login', { waitUntil: 'domcontentloaded' });
  await page.fill('#rcmloginuser', user);
  await page.fill('#rcmloginpwd', pass);
  await Promise.all([
    page.waitForURL((u) => !/_task=login/.test(u.search) && !/\/\?_task=login$/.test(u.href), { timeout: 20000 }),
    page.click('#rcmloginsubmit'),
  ]);
  await page.waitForFunction(() => window.rcmail && rcmail.env && rcmail.env.task && rcmail.env.task !== 'login', null, { timeout: 20000 });
}

export async function openMail(page, mbox = 'INBOX') {
  await page.goto(`${RC_URL}/?_task=mail&_mbox=${encodeURIComponent(mbox)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#messagelist tbody tr', { timeout: 15000 });
}

/** Minimal runner: named async tests, one browser per engine, a summary at the end. */
export async function run(title, tests) {
  const engines = (process.env.ENGINES || 'chromium,webkit').split(',').map((s) => s.trim()).filter(Boolean);
  const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
  let failed = 0, passed = 0;
  const results = [];
  for (const engine of engines) {
    let browser;
    try { browser = await launch(engine); }
    catch (e) { console.log(`\n[${engine}] cannot launch: ${e.message.split('\n')[0]}`); failed++; continue; }
    console.log(`\n${title} — ${engine} ${browser.version()}`);
    for (const [name, fn] of tests) {
      if (only && !only.test(name)) continue;
      const t0 = Date.now();
      try {
        await fn(browser, engine);
        passed++; results.push({ engine, name, ok: true });
        console.log(`  ok   ${name} (${Date.now() - t0} ms)`);
      } catch (e) {
        failed++; results.push({ engine, name, ok: false, error: e.message });
        console.log(`  FAIL ${name}: ${e.message.split('\n')[0]}`);
      }
    }
    await browser.close();
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  return { passed, failed, results };
}

export function assert(cond, msg) { if (!cond) throw new Error(msg); }
export const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
