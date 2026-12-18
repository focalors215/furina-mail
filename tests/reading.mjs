// Reading view (message body) tests: kind detection, token styling, quote rails,
// original/adaptive switch, theme sync, untouched content, remote blocking, compose isolation.
// Needs the local Roundcube + fake mail server with the "Reading" folder (tests/README.md).
// Screenshots: SHOTS=docs/截图 ENGINES=chromium node tests/reading.mjs
import { mkdirSync } from 'node:fs';
import { RC_URL, login, run, assert } from './lib.mjs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const KINDS = { plain: 'plain', 'html-white': 'simple', quotes: 'simple', images: 'simple', table: 'simple',
  invoice: 'simple', forward: 'simple', newsletter: 'complex', subscription: 'complex' };
const lum = (rgb) => {
  const [r, g, b] = rgb.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const alpha = (c) => (c.match(/[\d.]+/g)[3] === undefined ? 1 : +c.match(/[\d.]+/g)[3]);

async function open(browser, scheme, kind, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, colorScheme: scheme, locale: 'zh-CN', ...extra });
  const page = await ctx.newPage();
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await login(page);
  await page.goto(`${RC_URL}/?_task=mail&_mbox=Reading`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#messagelist tbody tr');
  await page.locator('#messagelist tbody tr', { hasText: `[${kind}]` }).click();
  const frame = await waitFrame(page);
  return { ctx, page, frame, requests };
}
async function waitFrame(page) {
  await page.waitForFunction(() => {
    const f = document.querySelector('#messagecontframe');
    const b = f && f.contentDocument && f.contentDocument.getElementById('messagebody');
    return b && b.getAttribute('data-fm-kind');
  }, null, { timeout: 15000 });
  return page.frames().find((f) => /_action=preview/.test(f.url()));
}
const info = (frame) => frame.evaluate(() => {
  const box = document.getElementById('messagebody');
  const part = box.querySelector('.message-htmlpart') || box.querySelector('.message-part');
  const cs = (e) => getComputedStyle(e);
  return { kind: box.dataset.fmKind, view: box.dataset.fmView, dark: document.documentElement.classList.contains('dark-mode'),
    partBg: cs(part).backgroundColor, partColor: cs(part).color, partFilter: cs(part).filter,
    toggle: !!document.querySelector('.fm-mailview'), panel: cs(document.body).backgroundColor };
});

const tests = [];
const T = (n, f) => tests.push([n, f]);

for (const [kind, expect] of Object.entries(KINDS)) {
  T(`kind: [${kind}] is ${expect}`, async (b) => {
    const { ctx, frame } = await open(b, 'dark', kind);
    const i = await info(frame);
    await ctx.close();
    assert(i.kind === expect, `got ${i.kind}`);
  });
}

for (const scheme of ['dark', 'light']) {
  for (const kind of ['plain', 'html-white', 'quotes', 'table', 'invoice', 'forward', 'images']) {
    T(`${scheme}: [${kind}] blends into the panel (no white sheet, no filter)`, async (b) => {
      const { ctx, frame } = await open(b, scheme, kind);
      const i = await info(frame);
      const r = await frame.evaluate(() => [...document.querySelectorAll('#messagebody, #messagebody *')].filter((e) => {
        const f = getComputedStyle(e).filter; return f && f !== 'none';
      }).length);
      await ctx.close();
      assert(alpha(i.partBg) === 0, `body sheet background ${i.partBg}`);
      assert(i.partFilter === 'none' && r === 0, 'filter on mail content');
      assert(i.dark === (scheme === 'dark'), 'theme class');
      const textL = lum(i.partColor);
      assert(scheme === 'dark' ? textL > 0.5 : textL < 0.1, `text colour ${i.partColor}`);
    });
  }
  T(`${scheme}: inline white backgrounds and dark text are neutralised`, async (b) => {
    const { ctx, frame } = await open(b, scheme, 'html-white');
    const bad = await frame.evaluate(() => [...document.querySelectorAll('.rcmBody, .rcmBody *')].map((e) => {
      const s = getComputedStyle(e); return [e.tagName, s.backgroundColor, s.color];
    }));
    await ctx.close();
    const dark = scheme === 'dark';
    for (const [tag, bg, fg] of bad) {
      if (alpha(bg) > 0.3) assert(!dark || lum(bg) < 0.1, `${tag} bg ${bg} in dark`);
      assert(dark ? lum(fg) > 0.18 : lum(fg) < 0.35, `${tag} text ${fg} unreadable in ${scheme}`);
    }
  });
  T(`${scheme}: quote rails — vertical, tokenised, sea blue then champagne`, async (b) => {
    const { ctx, frame } = await open(b, scheme, 'quotes');
    const q = await frame.evaluate(() => [...document.querySelectorAll('.rcmBody blockquote')].map((e) => {
      const s = getComputedStyle(e);
      return { shadow: s.boxShadow, border: s.borderLeftWidth, bg: s.backgroundColor, color: s.color };
    }));
    await ctx.close();
    assert(q.length >= 4, 'nested quotes');
    for (const x of q) assert(x.border === '0px' && /inset/.test(x.shadow) && alpha(x.bg) === 0, JSON.stringify(x));
    const rail = (s) => s.match(/rgb[^)]+\)/)[0];
    assert(rail(q[0].shadow) !== rail(q[1].shadow) && rail(q[1].shadow) !== rail(q[2].shadow), 'depth colours differ');
    const [r, g, bl] = rail(q[1].shadow).match(/\d+/g).map(Number);
    assert(r > bl && g > bl, `depth 2 should be champagne, got ${rail(q[1].shadow)}`);
  });
  T(`${scheme}: plain text quotes use the same rails`, async (b) => {
    const { ctx, frame } = await open(b, scheme, 'plain');
    const q = await frame.evaluate(() => [...document.querySelectorAll('.message-part blockquote')].map((e) => getComputedStyle(e).boxShadow));
    await ctx.close();
    assert(q.length === 3 && q.every((s) => /inset/.test(s)), q.join(' | '));
  });
}

T('designed mail keeps its own colours, tables and images in both themes', async (b) => {
  for (const scheme of ['dark', 'light']) {
    const { ctx, frame } = await open(b, scheme, 'newsletter');
    const r = await frame.evaluate(() => ({
      hdr: getComputedStyle(document.querySelector('td[bgcolor="#0b3d5c"]')).backgroundColor,
      cta: getComputedStyle(document.querySelector('td[bgcolor="#c8963e"]')).backgroundColor,
      marked: document.querySelectorAll('#messagebody [data-fm-bg],#messagebody [data-fm-fg],#messagebody [data-fm-lift],#messagebody [data-fm-keep]').length,
      imgs: document.querySelectorAll('#messagebody img').length, tables: document.querySelectorAll('#messagebody table').length,
      filter: getComputedStyle(document.querySelector('.message-htmlpart')).filter }));
    await ctx.close();
    assert(r.hdr === 'rgb(11, 61, 92)' && r.cta === 'rgb(200, 150, 62)', JSON.stringify(r));
    assert(r.marked === 0 && r.imgs === 1 && r.tables === 3 && r.filter === 'none', JSON.stringify(r));
  }
  const { ctx, frame } = await open(b, 'dark', 'subscription');
  const bg = await frame.evaluate(() => getComputedStyle(document.querySelector('.rcmBody > div')).backgroundColor);
  await ctx.close();
  assert(bg === 'rgb(16, 24, 32)', bg);
});

T('switch: original ⇄ adaptive, remembered after reload', async (b) => {
  const { ctx, page, frame } = await open(b, 'dark', 'html-white');
  assert((await info(frame)).toggle, 'toggle present');
  await frame.click('.fm-mailview button[data-view="original"]');
  let i = await info(frame);
  assert(i.view === 'original' && lum(i.partBg) > 0.9, `original view bg ${i.partBg}`);
  const f2 = await (async () => { await page.locator('#messagelist tbody tr', { hasText: '[plain]' }).click(); await page.waitForTimeout(800);
    await page.locator('#messagelist tbody tr', { hasText: '[html-white]' }).click(); return waitFrame(page); })();
  i = await info(f2);
  assert(i.view === 'original', 'preference not kept');
  await f2.click('.fm-mailview button[data-view="smart"]');
  i = await info(f2);
  await ctx.close();
  assert(i.view === 'smart' && alpha(i.partBg) === 0, 'back to adaptive');
});

T('switch: plain text mail has no switch', async (b) => {
  const { ctx, frame } = await open(b, 'dark', 'plain');
  const i = await info(frame); await ctx.close();
  assert(!i.toggle, 'toggle on plain mail');
});

T('theme switch updates the body in the same frame, never white', async (b) => {
  const { ctx, page, frame } = await open(b, 'light', 'html-white');
  const r = await frame.evaluate(() => {
    const root = document.documentElement, part = document.querySelector('.message-htmlpart'), out = [];
    const snap = () => { const s = getComputedStyle(part); out.push([root.classList.contains('dark-mode'), s.backgroundColor, s.color]); };
    snap(); root.classList.add('dark-mode'); snap(); root.classList.remove('dark-mode'); snap();
    return out;
  });
  await ctx.close();
  assert(r.every((x) => alpha(x[1]) === 0), 'white sheet during switch: ' + JSON.stringify(r));
  assert(lum(r[1][2]) > 0.5 && lum(r[0][2]) < 0.1 && lum(r[2][2]) < 0.1, JSON.stringify(r));
});

T('mail content is untouched: markup, text, links and images identical to the server response', async (b) => {
  for (const kind of ['html-white', 'quotes', 'images', 'newsletter']) {
    const { ctx, page, frame } = await open(b, 'dark', kind);
    const url = frame.url();
    const r = await frame.evaluate(async (u) => {
      const html = await (await fetch(u, { credentials: 'same-origin' })).text();
      const orig = new DOMParser().parseFromString(html, 'text/html').querySelector('.message-htmlpart');
      const live = document.querySelector('.message-htmlpart').cloneNode(true);
      live.querySelectorAll('*').forEach((e) => [...e.attributes].filter((a) => /^data-fm-/.test(a.name)).forEach((a) => e.removeAttribute(a.name)));
      return { same: orig.innerHTML === live.innerHTML, len: orig.innerHTML.length };
    }, url);
    await ctx.close();
    assert(r.same && r.len > 50, `${kind}: DOM differs from server response`);
  }
});

T('remote images stay blocked; no external request; Roundcube notice stays', async (b) => {
  const { ctx, page, frame, requests } = await open(b, 'dark', 'images');
  const r = await frame.evaluate(() => ({
    srcs: [...document.querySelectorAll('.message-htmlpart img')].map((i) => i.getAttribute('src')),
    notice: getComputedStyle(document.getElementById('remote-objects-message')).display }));
  await page.waitForTimeout(500);
  await ctx.close();
  assert(!requests.some((u) => /tracker\.example\.invalid/.test(u)), 'tracker requested');
  assert(!r.srcs.some((s) => /tracker/.test(s)) && r.notice !== 'none', JSON.stringify(r));
});

T('compose editor is unaffected (no reading hooks, no reading.css)', async (b) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', locale: 'zh-CN' });
  const page = await ctx.newPage(); await login(page);
  await page.goto(`${RC_URL}/?_task=mail&_action=compose&_html=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#compose-subject');
  await page.evaluate(() => rcmail.command('toggle-editor', { id: 'composebody', html: true }));
  await page.waitForSelector('iframe[id$="_ifr"]', { timeout: 15000 });
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => {
    const ed = document.querySelector('iframe[id$="_ifr"]');
    const d = ed && ed.contentDocument;
    return { box: !!document.getElementById('messagebody'), bar: !!document.querySelector('.fm-mailview'), hooks: document.querySelectorAll('[data-fm-kind],[data-fm-view]').length,
      editor: !!d, editorHooks: d ? d.querySelectorAll('[data-fm-kind],[data-fm-view],.fm-mailview').length : 0,
      editorSheets: d ? [...d.styleSheets].map((s) => s.href || '').filter((h) => /reading\.css/.test(h)).length : 0 };
  });
  await ctx.close();
  assert(r.editor, 'HTML editor did not load');
  assert(!r.box && !r.bar && r.hooks === 0 && r.editorHooks === 0 && r.editorSheets === 0, JSON.stringify(r));
});

if (SHOTS) {
  for (const scheme of ['light', 'dark']) {
    for (const kind of Object.keys(KINDS)) {
      T(`screenshot ${scheme} ${kind}`, async (b, engine) => {
        const { ctx, page } = await open(b, scheme, kind);
        await page.waitForTimeout(800);
        await page.mouse.move(1438, 898);
        await page.screenshot({ path: `${SHOTS}/${engine}-${scheme}-reading-${kind}.png` });
        await ctx.close();
      });
    }
  }
}

const { failed } = await run('Reading view', tests);
process.exit(failed ? 1 : 0);
