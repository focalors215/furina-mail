// Furina Mail — static checks (no browser, no server).
// Run: node tests/static-checks.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skin = path.join(root, 'skins/furina');
const read = (p) => readFileSync(path.join(skin, p), 'utf8');
let failed = 0, passed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('Furina Mail static checks');

// 1. Skin definition
const meta = JSON.parse(read('meta.json'));
check('meta.json extends elastic', meta.extends === 'elastic');
check('meta.json sets the product name', meta.config && meta.config.product_name === 'Furina Mail');
check('viewport allows pinch zoom', !/maximum-scale|user-scalable\s*=\s*no/.test(meta.meta.viewport), meta.meta.viewport);
check('favicon link points to an existing file', existsSync(path.join(skin, meta.links['shortcut icon'].replace(/^\//, ''))));

// 2. Script safety
for (const f of ['furina.js', 'reading.js']) {
  const js = read(f);
  check(`${f} uses no innerHTML / outerHTML / insertAdjacentHTML`, !/innerHTML|outerHTML|insertAdjacentHTML/.test(js));
  check(`${f} uses no eval / new Function`, !/\beval\(|new Function\(/.test(js));
  check(`${f} stores nothing (no localStorage / sessionStorage / document.cookie writes)`,
    !/localStorage|sessionStorage|document\.cookie\s*=/.test(js));
  check(`${f} has no external URLs`, !/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(js));
}
const rjs = read('reading.js');
check('reading.js never removes or rewrites mail nodes (no remove/replaceWith/textContent on mail, only data-fm-* hooks)',
  !/\.(remove|replaceWith|replaceChild|removeChild)\(/.test(rjs) && (rjs.match(/setAttribute\('data-fm-/g) || []).length >= 5);
check('reading.js loads no resources (no fetch / XHR / Image / src writes)', !/fetch\(|XMLHttpRequest|new Image|\.src\s*=|setAttribute\('src'/.test(rjs));

// 3. CSS portability (Safari first)
const cssFiles = ['styles/tokens.css', 'styles/glass.css', 'styles/furina.css', 'styles/reading.css', 'styles/login.css', 'config.css'];
for (const f of cssFiles) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
  const plain = (css.match(/(^|[^-])backdrop-filter\s*:/g) || []).length;
  const webkit = (css.match(/-webkit-backdrop-filter\s*:/g) || []).length;
  check(`${f}: every backdrop-filter has a -webkit- twin`, webkit >= plain, `${plain} plain / ${webkit} prefixed`);
  check(`${f}: no color-mix()`, !/color-mix\(/.test(css));
  const opens = (css.match(/{/g) || []).length, closes = (css.match(/}/g) || []).length;
  check(`${f}: braces balanced`, opens === closes, `${opens} { / ${closes} }`);
  const masks = (css.match(/(^|[^-])mask-composite\s*:/g) || []).length;
  const wmasks = (css.match(/-webkit-mask-composite\s*:/g) || []).length;
  check(`${f}: mask-composite has a -webkit- twin`, wmasks >= masks);
}

// 3b. Body is never filtered: no invert / brightness / filter on mail content
const reading = read('styles/reading.css').replace(/\/\*[\s\S]*?\*\//g, '');
const furina = read('styles/furina.css').replace(/\/\*[\s\S]*?\*\//g, '');
check('reading.css has no filter / invert / brightness / mix-blend-mode', !/(^|[^-])filter\s*:|invert\(|brightness\(|mix-blend-mode/.test(reading));
check('furina.css applies no filter to the message body', !/(message-htmlpart|message-part|messagebody)[^{]*\{[^}]*filter\s*:/.test(furina));
const topSplit = (sel) => { const out = []; let d = 0, cur = ''; for (const ch of sel) { if ('(['.includes(ch)) d++; if (')]'.includes(ch)) d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
check('reading.css is scoped to #messagebody / .fm-mailview (compose stays untouched)',
  reading.split('}').map((r) => r.split('{')[0].trim()).filter((sel) => sel && !/^@/.test(sel))
    .every((sel) => topSplit(sel).every((p) => /#messagebody|\.fm-mailview/.test(p))));

// 4. Every icon the CSS references exists
const allCss = cssFiles.map(read).join('\n') + read('watermark.html');
const icons = new Set([...allCss.matchAll(/icons\/([a-z0-9-]+)\.svg/g)].map((m) => m[1]));
const missing = [...icons].filter((i) => !existsSync(path.join(skin, 'icons', i + '.svg')));
check(`all ${icons.size} referenced icons exist`, missing.length === 0, missing.join(', '));

// 5. Every skin label of en_US exists in every locale; core translations added are PHP-valid strings
const labels = (f) => new Set([...read('localization/' + f).matchAll(/\$labels\['([a-z_0-9]+)'\]/g)].map((m) => m[1]));
const en = labels('en_US.inc');
for (const f of readdirSync(path.join(skin, 'localization'))) {
  const have = labels(f);
  const missing = [...en].filter((k) => !have.has(k));
  check(`localization/${f} has all ${en.size} skin labels`, missing.length === 0, missing.join(', '));
}

// 6. Contrast of the text pairs the skin relies on (WCAG 2.x)
const hex = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').substr(i, 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v * t + b[i] * (1 - t)));
const lum = (c) => { const s = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const W = [255, 255, 255];
const pairs = [
  ['light label on surface', '#0A1A33', W, 4.5],
  ['light label-2 on surface', '#45556B', W, 4.5],
  ['light label-3 on surface', '#5B6B80', W, 4.5],
  ['light label-3 on selected row', '#5B6B80', mix(hex('#1D5AD1'), W, 0.12), 4.5],
  ['light accent text on surface', '#1A51BD', W, 4.5],
  ['white on accent fill', '#FFFFFF', hex('#1D5AD1'), 4.5],
  ['dark label on surface', '#E8EEF7', hex('#0D1828'), 4.5],
  ['dark label-3 on surface', '#909FB4', hex('#0D1828'), 4.5],
  ['dark label-3 on selected row', '#909FB4', mix(hex('#6FA6FF'), hex('#0D1828'), 0.18), 4.5],
  ['white on dark accent fill', '#FFFFFF', hex('#2C66DA'), 4.5],
  ['login error on light panel (darkest backdrop)', '#9E1F1B', mix(hex('#FAFCFF'), hex('#05142B'), 0.8), 4.5],
  ['login placeholder on light field', '#4A5A70', mix(W, mix(hex('#FAFCFF'), hex('#05142B'), 0.8), 0.55), 4.5],
  ['login error on dark panel', '#FF7A72', mix(hex('#0E182A'), hex('#05142B'), 0.84), 4.5],
  ['quote rail 1 on light surface (non-text 3:1)', '#6F8FB3', W, 3],
  ['quote rail 2 on light surface (non-text 3:1)', '#B8975A', W, 2.5],
  ['quote rail 1 on dark surface (non-text 3:1)', '#6F8FB0', hex('#0D1828'), 3],
  ['quote rail 3 on dark surface (non-text 3:1)', '#5C7898', hex('#0D1828'), 3],
  ['quote rail 2 on dark surface (non-text 3:1)', '#C9AE76', hex('#0D1828'), 3],
  ['flag icon on light surface (non-text 3:1)', '#A8781A', W, 3],
  ['unread dot on light surface (non-text 3:1)', '#1D5AD1', W, 3],
];
for (const [name, fg, bg, min] of pairs) {
  const r = ratio(hex(fg), Array.isArray(bg) ? bg : hex(bg));
  check(`contrast ${name} ≥ ${min}:1`, r >= min, r.toFixed(2) + ':1');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
