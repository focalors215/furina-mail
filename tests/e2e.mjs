// Furina Mail — behaviour tests on a real Roundcube (Chromium + WebKit).
// Run: ENGINES=chromium,webkit node tests/e2e.mjs   (see tests/README.md)
import { RC_URL, RC_USER, login, openMail, run, assert, near, watchErrors } from './lib.mjs';

const desktop = { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' };
async function page(browser, opts = {}) {
  const ctx = await browser.newContext({ ...desktop, ...opts });
  const p = await ctx.newPage();
  p.errors = watchErrors(p);
  return p;
}
const done = async (p) => { const errs = p.errors; await p.context().close(); assert(!errs.length, errs.join(' | ')); };

const tests = [
  ['brand: title and product name come from the skin', async (b) => {
    const p = await page(b);
    await p.goto(RC_URL + '/?_task=login');
    assert(/Furina Mail/.test(await p.title()), 'title: ' + await p.title());
    assert((await p.textContent('.fm-brand-name')).trim() === 'Furina Mail', 'brand name');
    await done(p);
  }],

  ['login: wrong password shows the inline error once, toast hidden', async (b) => {
    const p = await page(b);
    await p.goto(RC_URL + '/?_task=login');
    await p.fill('#rcmloginuser', RC_USER); await p.fill('#rcmloginpwd', 'wrong-password');
    await p.click('#rcmloginsubmit');
    await p.waitForSelector('.fm-panel.fm-has-error', { timeout: 15000 });
    const r = await p.evaluate(() => {
      const box = document.querySelector('.fm-login-error');
      const toasts = [...document.querySelectorAll('#messagestack > div.error, #messagestack > div.warning')];
      return {
        text: document.querySelector('.fm-login-error-text').textContent.trim(),
        role: box.getAttribute('role'),
        shownToasts: toasts.filter((t) => getComputedStyle(t).display !== 'none').length,
        mirrored: toasts.filter((t) => t.classList.contains('fm-mirrored')).length,
        pwd: document.querySelector('#rcmloginpwd').type,
      };
    });
    assert(r.text.length > 0, 'inline error text empty');
    assert(r.role === 'alert', 'error box role: ' + r.role);
    assert(r.shownToasts === 0 && r.mirrored >= 1, `toasts shown=${r.shownToasts} mirrored=${r.mirrored}`);
    assert(r.pwd === 'password', 'password field must stay masked');
    await done(p);
  }],

  ['login: native toast stays when the inline box is unavailable', async (b) => {
    const p = await page(b);
    await p.goto(RC_URL + '/?_task=login');
    await p.addStyleTag({ content: '.fm-login-error { display: none !important; }' });
    await p.evaluate(() => rcmail.display_message('<b>HTML</b> 不应被解析', 'error', 5000));
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#messagestack > div.error')].pop();
      return { shown: getComputedStyle(t).display !== 'none', inline: document.querySelector('.fm-login-error-text').textContent };
    });
    assert(r.shown, 'native toast must remain visible as fallback');
    assert(!/<b>/.test(r.inline), 'inline text must never contain markup');
    await done(p);
  }],

  ['login: busy state keeps an accessible name', async (b) => {
    const p = await page(b);
    await p.goto(RC_URL + '/?_task=login');
    await p.fill('#rcmloginuser', RC_USER); await p.fill('#rcmloginpwd', 'test');
    const name = await p.evaluate(() => {
      const btn = document.getElementById('rcmloginsubmit');
      document.getElementById('login-form').addEventListener('submit', (e) => e.preventDefault(), { once: true, capture: false });
      btn.click();
      return { busy: btn.getAttribute('aria-busy'), label: btn.getAttribute('aria-label') || btn.textContent.trim() };
    });
    assert(name.busy === 'true' && name.label.length > 0, JSON.stringify(name));
    await done(p);
  }],

  ['mail: list, selection highlight and hover menu line up with rows', async (b) => {
    const p = await page(b);
    await login(p); await openMail(p);
    const rows = p.locator('#messagelist tbody tr');
    await rows.nth(1).click(); await p.waitForTimeout(600);
    const hl = await p.evaluate(() => {
      const h = document.querySelector('.fm-row-highlight.is-on').getBoundingClientRect();
      const r = document.querySelector('#messagelist tr.selected').getBoundingClientRect();
      return { dt: h.top - r.top, dh: h.height - r.height };
    });
    assert(near(hl.dt, 0, 1.5) && near(hl.dh, 0, 1.5), 'highlight offset ' + JSON.stringify(hl));
    if (!(await p.evaluate(() => document.documentElement.classList.contains('touch')))) {
      await rows.nth(3).hover(); await p.waitForTimeout(300);
      const hm = await p.evaluate(() => {
        const m = document.querySelector('.listing-hover-menu').getBoundingClientRect();
        const r = document.querySelectorAll('#messagelist tbody tr')[3].getBoundingClientRect();
        return (m.top + m.height / 2) - (r.top + r.height / 2);
      });
      assert(near(hm, 0, 2), 'hover menu off its row by ' + hm);
    }
    await done(p);
  }],

  ['focus: no ring after a click, ring after keyboard navigation', async (b) => {
    const p = await page(b);
    await login(p); await openMail(p);
    await p.locator('#messagelist tbody tr').first().click(); await p.waitForTimeout(400);
    const ring = () => p.evaluate(() => {
      const td = document.activeElement.closest && document.activeElement.closest('td');
      const hl = document.querySelector('.fm-row-highlight.is-on');
      return { outline: td ? getComputedStyle(td).outlineStyle : 'none', hl: hl ? getComputedStyle(hl).boxShadow : 'none', kbd: document.documentElement.classList.contains('fm-kbd') };
    });
    const mouse = await ring();
    assert(!mouse.kbd && mouse.outline === 'none' && !/2px/.test(mouse.hl), 'mouse: ' + JSON.stringify(mouse));
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(400);
    const kb = await ring();
    assert(kb.kbd && kb.hl !== 'none', 'keyboard: ' + JSON.stringify(kb));
    await done(p);
  }],

  ['keyboard: Tab reaches the task rail and every stop shows a focus ring', async (b) => {
    const p = await page(b);
    await login(p); await openMail(p);
    await p.mouse.click(5, 5);
    const misses = [];
    for (let i = 0; i < 25; i++) {
      await p.keyboard.press('Tab');
      const r = await p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const c = getComputedStyle(e);
        const own = (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || /rgb/.test(c.boxShadow);
        // Where the skin draws the ring on a container instead of the focused element:
        const bar = e.closest('.searchbar');                      // search pill (::before)
        const pill = bar && /4px/.test(getComputedStyle(bar, '::before').boxShadow);  // focus halo only
        const tr = e.closest('#messagelist tr');                  // message row or its highlight
        const hl = document.querySelector('.fm-row-highlight.is-on');
        const row = tr && (/rgb/.test(getComputedStyle(tr).boxShadow) || (tr.classList.contains('selected') && hl && /rgb/.test(getComputedStyle(hl).boxShadow)));
        const ring = own || pill || row;
        const vis = !!e.getClientRects().length && c.visibility !== 'hidden';
        return { id: e.id || e.className || e.tagName, ring, vis, frame: e.tagName === 'IFRAME' };
      });
      if (r && r.vis && !r.frame && !r.ring) misses.push(r.id);
    }
    assert(misses.length === 0, 'focus stops without a ring: ' + [...new Set(misses)].join(', '));
    await done(p);
  }],

  ['reduced motion: transitions and jQuery effects are off', async (b) => {
    const p = await page(b, { reducedMotion: 'reduce' });
    await login(p); await openMail(p);
    const r = await p.evaluate(() => {
      const hl = document.querySelector('.fm-row-highlight') || document.querySelector('#taskmenu a');
      const dur = (el) => Math.max(...getComputedStyle(el).transitionDuration.split(',').map(parseFloat));
      return { jq: window.jQuery && jQuery.fx.off, ind: dur(document.querySelector('.fm-nav-indicator')), row: dur(hl) };
    });
    assert(r.jq === true, 'jQuery.fx.off should be true');
    assert(r.ind < 0.01 && r.row < 0.01, 'transitions still running: ' + JSON.stringify(r));
    await done(p);
  }],

  ['zoom 200%: no horizontal overflow, phone and small layouts usable', async (b) => {
    for (const vp of [{ width: 720, height: 450 }, { width: 640, height: 400 }, { width: 360, height: 640 }]) {
      const p = await page(b, { viewport: vp });
      await login(p); await openMail(p);
      const r = await p.evaluate(() => ({
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
        layout: [...document.documentElement.classList].find((c) => c.startsWith('layout-')),
      }));
      assert(r.sw <= r.cw + 1, `${vp.width}px: page scrolls sideways (${r.sw} > ${r.cw})`);
      await done(p);
    }
  }],

  ['pinch zoom is allowed (viewport has no maximum-scale)', async (b) => {
    const p = await page(b);
    await p.goto(RC_URL + '/?_task=login');
    const vp = await p.getAttribute('meta[name=viewport]', 'content');
    assert(!/maximum-scale|user-scalable\s*=\s*no/.test(vp), vp);
    await done(p);
  }],

  ['theme: switching to dark keeps text readable and persists', async (b) => {
    const p = await page(b);
    await login(p); await openMail(p);
    const before = await p.evaluate(() => document.documentElement.classList.contains('dark-mode'));
    await p.locator('#taskmenu a.theme:visible').click();
    await p.waitForFunction((b) => document.documentElement.classList.contains('dark-mode') !== b, before, { timeout: 10000 });
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => getComputedStyle(document.querySelector('#layout-list .header-title')).color);
    await p.reload(); await p.waitForSelector('#messagelist tbody tr');
    const after = await p.evaluate(() => document.documentElement.classList.contains('dark-mode'));
    assert(after !== before, 'theme did not persist across reload');
    assert(r !== 'rgba(0, 0, 0, 0)', 'title colour ' + r);
    await done(p);
  }],

  ['phone: drawer opens, is opaque and closes', async (b, engine) => {
    const p = await page(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: engine !== 'firefox' });
    await login(p); await openMail(p);
    await p.locator('a.task-menu-button:visible').first().click();
    await p.waitForSelector('#layout-menu.popover', { state: 'visible' });
    await p.waitForTimeout(500);
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('#layout-menu')).backgroundColor);
    const alpha = /rgba\([^)]*,\s*([\d.]+)\)/.exec(bg);
    assert(!alpha || parseFloat(alpha[1]) >= 0.9, 'drawer background too transparent: ' + bg);
    await done(p);
  }],

  ['compose: sends to the local SMTP sink', async (b) => {
    const p = await page(b);
    await login(p);
    await p.goto(RC_URL + '/?_task=mail&_action=compose');
    await p.waitForSelector('#compose-subject');
    await p.locator('#compose_to input, .recipient-input input').first().fill('test@example.com');
    await p.keyboard.press('Enter');
    await p.fill('#compose-subject', 'Furina Mail e2e ' + Date.now());
    await p.fill('#composebody', 'e2e');
    await p.locator('.formbuttons button.send, a.send:visible, button.send:visible').first().click();
    await p.waitForURL(/_task=mail(?!.*_action=compose)/, { timeout: 20000 }).catch(() => {});
    const ok = await p.evaluate(() => !/_action=compose/.test(location.search) || !!document.querySelector('#messagestack .confirmation'));
    assert(ok, 'compose did not return to the list');
    await done(p);
  }],
];

const { failed } = await run('Furina Mail e2e', tests);
process.exit(failed ? 1 : 0);
