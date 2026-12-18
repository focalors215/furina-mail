// Reading view (message body) tests: kind detection, token styling, quote rails,
// original/adaptive switch, theme sync, untouched content, remote blocking, compose isolation.
// Needs the local Roundcube + fake mail server with the "Reading" folder (tests/README.md).
// Screenshots: SHOTS=docs/截图 ENGINES=chromium node tests/reading.mjs
import { mkdirSync } from 'node:fs';
import { RC_URL, login, run, assert } from './lib.mjs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const KINDS = { plain: 'plain', 'html-white': 'text', quotes: 'text', images: 'text', table: 'text', invoice: 'text', forward: 'text',
  outlook: 'text', foxmail: 'text', vivo: 'text', qq: 'text', newsletter: 'designed', subscription: 'designed' };
const TEXT = Object.keys(KINDS).filter((k) => KINDS[k] === 'text');
const HTML = Object.keys(KINDS).filter((k) => k !== 'plain');
const lum = (rgb) => {
  const [r, g, b] = rgb.match(/[\d.]+/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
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
async function setView(frame, view) {
  await frame.click(`.fm-mailview button[data-view="${view}"]`);
}
const info = (frame) => frame.evaluate(() => {
  const box = document.getElementById('messagebody');
  const part = box.querySelector('.message-htmlpart') || box.querySelector('.message-part');
  const cs = (e) => getComputedStyle(e);
  return { kind: box.dataset.fmKind, view: box.dataset.fmView, adapt: box.dataset.fmAdapt || '', dark: document.documentElement.classList.contains('dark-mode'),
    partBg: cs(part).backgroundColor, partColor: cs(part).color, partFilter: cs(part).filter,
    toggle: !!document.querySelector('.fm-mailview'), panel: cs(document.body).backgroundColor };
});

/* Real computed styles of every element in the mail body: light surfaces, unreadable text. */
const audit = (frame) => frame.evaluate(() => {
  const part = document.querySelector('.message-htmlpart');
  const rgb = (v) => { const m = String(v).match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const panel = rgb(getComputedStyle(document.body).backgroundColor);
  const backOf = (el) => {
    for (let e = el; e && e !== part.parentNode; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== 'none') return null;
      const c = rgb(s.backgroundColor);
      if (c && (c.length < 4 || c[3] >= 0.5)) return c;
    }
    return panel;
  };
  const onBrand = (el) => {   /* drawn on the mail's own brand colour (button, banner) */
    for (let e = el; e && e !== part.parentNode; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c && (c.length < 4 || c[3] >= 0.5)) return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 < 0.78;
    }
    return false;
  };
  const out = { light: [], low: [], checked: 0, kept: [] };
  for (const el of [part, ...part.querySelectorAll('*')]) {
    const s = getComputedStyle(el), c = rgb(s.backgroundColor);
    if (c && (c.length < 4 || c[3] >= 0.5)) {
      const pc = (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;
      if (pc >= 0.78) out.light.push(`${el.tagName} ${s.backgroundColor}`); else out.kept.push(s.backgroundColor);
    }
    if ([...el.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.nodeValue))) {
      const b = backOf(el), f = rgb(s.color);
      if (!b || !f) continue;
      out.checked++;
      const a = L(f), d = L(b), r = (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05);
      if (r < (onBrand(el) ? 2 : 4.5)) out.low.push(`${el.tagName} ${s.color} on rgb(${b.slice(0, 3)}) = ${r.toFixed(1)}`);
    }
  }
  return out;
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

for (const kind of HTML) {
  for (const view of ['smart', 'dark']) {
    T(`dark/${view}: [${kind}] no light surfaces, every text ≥ 4.5:1 (real computed styles)`, async (b) => {
      const { ctx, frame } = await open(b, 'dark', kind);
      if (view !== 'smart') await setView(frame, view);
      const a = await audit(frame);
      const i = await info(frame);
      const n = await frame.evaluate(() => [...document.querySelectorAll('#messagebody, #messagebody *')].filter((e) => { const f = getComputedStyle(e).filter; return f && f !== 'none'; }).length);
      await ctx.close();
      assert(i.view === view && i.dark, 'view/theme');
      assert(a.light.length === 0, 'light surfaces: ' + a.light.slice(0, 4).join(' | '));
      assert(a.low.length === 0, 'low contrast: ' + a.low.slice(0, 4).join(' | '));
      assert(a.checked > 0 && n === 0, `checked ${a.checked}, filters ${n}`);
      if (KINDS[kind] === 'text') assert(alpha(i.partBg) === 0, `sheet background ${i.partBg}`);
    });
  }
}

T('dark/original: the author\'s own white sheet is untouched', async (b) => {
  for (const kind of ['outlook', 'qq', 'html-white']) {
    const { ctx, frame } = await open(b, 'dark', kind);
    await setView(frame, 'original');
    const i = await info(frame); const a = await audit(frame);
    await ctx.close();
    assert(lum(i.partBg) > 0.9 && a.light.length > 0, `${kind}: ${i.partBg}`);
  }
});

for (const kind of ['plain', ...TEXT]) {
  T(`light: [${kind}] reads on the panel, dark text`, async (b) => {
    const { ctx, frame } = await open(b, 'light', kind);
    const i = await info(frame); await ctx.close();
    assert(alpha(i.partBg) === 0, `sheet ${i.partBg}`);
    assert(lum(i.partColor) < 0.1 && !i.dark, `text ${i.partColor}`);
  });
}

for (const scheme of ['dark', 'light']) {
  T(`${scheme}: quote rails — vertical, tokenised, sea blue then champagne`, async (b) => {
    const { ctx, frame } = await open(b, scheme, 'quotes');
    const q = await frame.evaluate(() => [...document.querySelectorAll('.rcmBody blockquote')].map((e) => {
      const s = getComputedStyle(e);
      return { shadow: s.boxShadow, border: s.borderLeftWidth, bg: s.backgroundColor };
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

T('stylesheet, nested-table and !important mails: the old failures', async (b) => {
  const { ctx, frame } = await open(b, 'dark', 'vivo');
  const v = await frame.evaluate(() => { const d = document.querySelector('.rcmBody > div'); const s = getComputedStyle(d); return [s.backgroundColor, getComputedStyle(d.firstElementChild).color, d.getAttribute('style')]; });
  await ctx.close();
  assert(/!important/.test(v[2]) && alpha(v[0]) === 0 && lum(v[1]) > 0.5, 'inline !important: ' + JSON.stringify(v));
  const q = await open(b, 'dark', 'qq');
  const w = await q.frame.evaluate(() => { const d = document.querySelector('.rcmBody > div'); return getComputedStyle(d).backgroundColor; });
  await q.ctx.close();
  assert(alpha(w) === 0, 'stylesheet white background: ' + w);
  const f = await open(b, 'dark', 'foxmail');
  const x = await f.frame.evaluate(() => ({ tables: document.querySelectorAll('.rcmBody table').length, imgs: document.querySelectorAll('.rcmBody img').length,
    bgs: [...document.querySelectorAll('.rcmBody table')].map((t) => getComputedStyle(t).backgroundColor) }));
  await f.ctx.close();
  assert(x.tables === 2 && x.imgs === 3 && x.bgs.every((c) => alpha(c) < 0.5), JSON.stringify(x));
});

T('designed mail keeps brand colours, layout, images and buttons in every view', async (b) => {
  for (const view of ['smart', 'dark']) {
    const { ctx, frame } = await open(b, 'dark', 'newsletter');
    if (view !== 'smart') await setView(frame, view);
    const r = await frame.evaluate(() => ({
      hdr: getComputedStyle(document.querySelector('td[bgcolor="#0b3d5c"]')).backgroundColor,
      cta: getComputedStyle(document.querySelector('td[bgcolor="#c8963e"]')).backgroundColor,
      ctaText: getComputedStyle(document.querySelector('td[bgcolor="#c8963e"] a')).color,
      imgs: document.querySelectorAll('#messagebody img').length, tables: document.querySelectorAll('#messagebody table').length,
      filter: getComputedStyle(document.querySelector('.message-htmlpart')).filter }));
    await ctx.close();
    assert(r.hdr === 'rgb(11, 61, 92)' && r.cta === 'rgb(200, 150, 62)' && r.ctaText === 'rgb(255, 255, 255)', `${view} ${JSON.stringify(r)}`);
    assert(r.imgs === 1 && r.tables === 3 && r.filter === 'none', JSON.stringify(r));
  }
  const { ctx, frame } = await open(b, 'dark', 'subscription');
  const bg = await frame.evaluate(() => getComputedStyle(document.querySelector('.rcmBody > div')).backgroundColor);
  await ctx.close();
  assert(bg === 'rgb(16, 24, 32)', bg);
});

T('light: designed mail is shown as designed on a sheet; switch hides dark mode button', async (b) => {
  const { ctx, frame } = await open(b, 'light', 'newsletter');
  const r = await frame.evaluate(() => ({ btn: getComputedStyle(document.querySelector('.fm-mailview button[data-view="dark"]')).display,
    sheet: getComputedStyle(document.querySelector('.message-htmlpart')).backgroundColor, hdr: getComputedStyle(document.querySelector('td[bgcolor="#0b3d5c"]')).backgroundColor }));
  await ctx.close();
  assert(r.btn === 'none' && lum(r.sheet) > 0.9 && r.hdr === 'rgb(11, 61, 92)', JSON.stringify(r));
});

T('switch: smart / dark / original, remembered after selecting another mail', async (b) => {
  const { ctx, page, frame } = await open(b, 'dark', 'outlook');
  const names = await frame.$$eval('.fm-mailview button', (bs) => bs.map((x) => x.dataset.view));
  assert(names.join() === 'smart,dark,original', names.join());
  await setView(frame, 'original');
  let i = await info(frame);
  assert(i.view === 'original' && lum(i.partBg) > 0.9, `original view bg ${i.partBg}`);
  await page.locator('#messagelist tbody tr', { hasText: '[plain]' }).click(); await page.waitForTimeout(1500);
  await page.locator('#messagelist tbody tr', { hasText: '[outlook]' }).click(); await page.waitForTimeout(1500);
  const f2 = await waitFrame(page);
  i = await info(f2);
  assert(i.view === 'original', 'preference not kept');
  await setView(f2, 'dark');
  assert((await info(f2)).view === 'dark' && alpha((await info(f2)).partBg) === 0, 'dark view');
  await setView(f2, 'smart');
  i = await info(f2);
  await ctx.close();
  assert(i.view === 'smart' && alpha(i.partBg) === 0, 'back to smart');
});

T('switch: plain text mail has no switch', async (b) => {
  const { ctx, frame } = await open(b, 'dark', 'plain');
  const i = await info(frame); await ctx.close();
  assert(!i.toggle, 'toggle on plain mail');
});

T('theme switch updates the body before the next paint, never white', async (b) => {
  for (const kind of ['html-white', 'vivo', 'outlook', 'newsletter']) {
    const { ctx, frame } = await open(b, 'light', kind);
    const r = await frame.evaluate(async () => {
      const root = document.documentElement, part = document.querySelector('.message-htmlpart'), out = [];
      const L = (v) => { const m = v.match(/[\d.]+/g).map(Number); return (m[0] * 0.299 + m[1] * 0.587 + m[2] * 0.114) / 255 * (m[3] === 0 ? 0 : 1); };
      const snap = () => { const s = getComputedStyle(part), d = document.querySelector('.rcmBody > div, .rcmBody > table') || part; out.push([root.classList.contains('dark-mode'), L(s.backgroundColor), L(getComputedStyle(d).backgroundColor), getComputedStyle(d).color]); };
      snap();
      root.classList.add('dark-mode'); await Promise.resolve(); await Promise.resolve(); snap();   /* microtasks only: no paint in between */
      root.classList.remove('dark-mode'); await Promise.resolve(); await Promise.resolve(); snap();
      return out;
    });
    await ctx.close();
    assert(r[1][1] < 0.3 && r[1][2] < 0.8 || kind === 'newsletter', `${kind} white after switch: ${JSON.stringify(r)}`);
    if (kind !== 'newsletter') assert(r[1][1] < 0.3 && r[1][2] < 0.3, `${kind}: ${JSON.stringify(r)}`);
  }
});

T('mail content is untouched: markup, text, links and images identical to the server response', async (b) => {
  for (const kind of ['html-white', 'quotes', 'images', 'newsletter', 'vivo', 'qq', 'foxmail', 'outlook']) {
    for (const view of ['original', 'smart']) {
      const { ctx, frame } = await open(b, 'dark', kind);
      if (view === 'original') await setView(frame, 'original');
      const url = frame.url();
      const r = await frame.evaluate(async (u) => {
        const html = await (await fetch(u, { credentials: 'same-origin' })).text();
        const orig = new DOMParser().parseFromString(html, 'text/html').querySelector('.message-htmlpart');
        const live = document.querySelector('.message-htmlpart').cloneNode(true);
        const oe = [orig, ...orig.querySelectorAll('*')], le = [live, ...live.querySelectorAll('*')];
        le.forEach((e) => [...e.attributes].filter((a) => /^data-fm-/.test(a.name)).forEach((a) => e.removeAttribute(a.name)));
        /* only elements whose own style says !important may carry an inline override, and only outside the original view */
        oe.forEach((e, i) => { if (/!important/.test(e.getAttribute('style') || '')) { e.removeAttribute('style'); le[i] && le[i].removeAttribute('style'); } });
        return { same: orig.innerHTML === live.innerHTML, len: orig.innerHTML.length };
      }, url);
      await ctx.close();
      assert(r.same && r.len > 50, `${kind}/${view}: DOM differs from server response`);
    }
  }
  const { ctx, frame } = await open(b, 'dark', 'vivo');
  await setView(frame, 'original');
  const st = await frame.evaluate(() => document.querySelector('.rcmBody > div').getAttribute('style'));
  await ctx.close();
  assert(/background-color: #ffffff !important; color: #333333 !important/.test(st), 'inline !important restored in original view: ' + st);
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

if (SHOTS) {
  for (const view of ['dark', 'original']) {
    T(`screenshot dark view=${view} newsletter`, async (b, engine) => {
      const { ctx, page, frame } = await open(b, 'dark', 'newsletter');
      await setView(frame, view); await page.waitForTimeout(600); await page.mouse.move(1438, 898);
      await page.screenshot({ path: `${SHOTS}/${engine}-dark-reading-newsletter-${view}.png` });
      await ctx.close();
    });
    T(`screenshot dark view=${view} qq`, async (b, engine) => {
      const { ctx, page, frame } = await open(b, 'dark', 'qq');
      await setView(frame, view); await page.waitForTimeout(600); await page.mouse.move(1438, 898);
      await page.screenshot({ path: `${SHOTS}/${engine}-dark-reading-qq-${view}.png` });
      await ctx.close();
    });
  }
}

const { failed } = await run('Reading view', tests);
process.exit(failed ? 1 : 0);
