// Real-page screenshots of the furina skin running in Roundcube.
// Run: OUT=docs/截图 ENGINES=webkit,chromium node tests/screens.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { RC_URL, launch, login, openMail } from './lib.mjs';

const OUT = process.env.OUT || 'screens';
const engines = (process.env.ENGINES || 'webkit').split(',');
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
mkdirSync(OUT, { recursive: true });

const viewports = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 2 },
  laptop: { width: 1280, height: 800, deviceScaleFactor: 2 },
  tablet: { width: 1024, height: 768, deviceScaleFactor: 2, hasTouch: true },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
};

async function settle(page, ms = 450) { await page.waitForTimeout(ms); }
async function selectFirst(page, n = 0) {
  await page.locator('#messagelist tbody tr').nth(n).click();
  await page.waitForFunction(() => {
    const f = document.querySelector('#messagecontframe');
    return f && f.contentDocument && f.contentDocument.querySelector('#messagebody, .message-part, .message-htmlpart');
  }, null, { timeout: 15000 }).catch(() => {});
  await settle(page, 700);
}

const shots = [
  ['login', 'desktop', async (p) => { await p.goto(RC_URL + '/?_task=login'); await settle(p, 1600); }],
  ['login-error', 'desktop', async (p) => {
    await p.goto(RC_URL + '/?_task=login'); await settle(p, 1200);
    await p.fill('#rcmloginuser', 'furina@example.com'); await p.fill('#rcmloginpwd', 'wrong');
    await p.click('#rcmloginsubmit'); await p.waitForSelector('.fm-has-error', { timeout: 10000 }); await settle(p, 900);
  }],
  ['login', 'phone', async (p) => { await p.goto(RC_URL + '/?_task=login'); await settle(p, 1600); }],
  ['mail-list', 'desktop', async (p) => { await login(p); await openMail(p); await settle(p, 800); }],
  ['mail-read', 'desktop', async (p) => { await login(p); await openMail(p); await selectFirst(p); }],
  ['mail-read', 'laptop', async (p) => { await login(p); await openMail(p); await selectFirst(p); }],
  ['mail-menu', 'desktop', async (p) => {
    await login(p); await openMail(p); await selectFirst(p);
    await p.locator('#messagemenulink:visible').click(); await settle(p, 1000);
  }],
  ['dialog', 'desktop', async (p) => {
    // Roundcube's own confirmation dialog (the one shown when Trash is unavailable)
    await login(p); await openMail(p); await selectFirst(p);
    await p.evaluate(() => rcmail.show_popup_dialog(rcmail.get_label('deletemessagesconfirm'), rcmail.get_label('delete'), [
      { text: rcmail.get_label('delete'), 'class': 'delete mainaction', click: function () { $(this).dialog('close'); } },
      { text: rcmail.get_label('cancel'), 'class': 'cancel', click: function () { $(this).dialog('close'); } }]));
    await p.waitForSelector('.ui-dialog', { state: 'visible' }); await settle(p, 1400);
  }],
  ['compose', 'desktop', async (p) => {
    await login(p); await p.goto(RC_URL + '/?_task=mail&_action=compose');
    await p.waitForSelector('#compose-subject'); await settle(p, 900);
  }],
  ['contacts', 'desktop', async (p) => { await login(p); await p.goto(RC_URL + '/?_task=addressbook'); await settle(p, 1000); }],
  ['settings', 'desktop', async (p) => { await login(p); await p.goto(RC_URL + '/?_task=settings&_action=preferences'); await settle(p, 1000); }],
  ['mail-list', 'tablet', async (p) => { await login(p); await openMail(p); await settle(p, 800); }],
  ['mail-list', 'phone', async (p) => { await login(p); await openMail(p); await settle(p, 800); }],
  ['mail-read', 'phone', async (p) => { await login(p); await openMail(p); await selectFirst(p); await settle(p, 600); }],
  ['drawer', 'phone', async (p) => {
    await login(p); await openMail(p);
    await p.locator('a.task-menu-button:visible').first().click(); await settle(p, 700);
  }],
];

for (const engine of engines) {
  const browser = await launch(engine);
  for (const scheme of ['light', 'dark']) {
    for (const [name, vp, fn] of shots) {
      const file = `${engine}-${scheme}-${vp}-${name}.png`;
      if (only && !only.test(file)) continue;
      const { width, height, ...device } = viewports[vp];
      const ctx = await browser.newContext({ viewport: { width, height }, ...device, colorScheme: scheme, locale: 'zh-CN' });
      const page = await ctx.newPage();
      try {
        await fn(page);
        // Park the pointer in a corner so hover states (row hover menu) don't show
        if (!device.hasTouch) { await page.mouse.move(width - 2, height - 2); await settle(page, 250); }
        await page.screenshot({ path: path.join(OUT, file) });
        console.log('  shot', file);
      } catch (e) {
        console.log('  FAIL', file, e.message.split('\n')[0]);
      }
      await ctx.close();
    }
  }
  await browser.close();
}
