/**
 * Furina Mail — reading view: adaptive message body for Roundcube 1.7 (Elastic child skin)
 *
 * Runs on the message preview / show page (needs #messagebody). Roundcube has already
 * sanitised the message; this file only reads the rendered result.
 *
 * What it does
 *  1. Measures the mail as the author designed it (computed styles, so inline CSS,
 *     <style> sheets, bgcolor/background attributes, inherited colours and inline
 *     !important are all accounted for) and works out, for every element, the colour
 *     it is really drawn on.
 *  2. Classifies the body:  plain (text/plain) · text (ordinary HTML, whatever its markup:
 *     sheets, nested tables, photos, white backgrounds) · designed (brand-coloured
 *     panels or background images).  Sheets, tables and photos never make a mail "designed".
 *  3. Marks only what needs adapting with data-fm-* hooks: light/white/pale backgrounds
 *     (data-fm-bg), text whose real contrast on the adapted surface is below 4.5:1
 *     (data-fm-fg), pale rules (data-fm-bd).  reading.css turns the hooks into design
 *     tokens in the dark theme.  Brand colours, layout, tables, images and buttons stay.
 *  4. Offers three views — smart / dark / original — remembered in the fmMailView cookie.
 *
 * Not touched: the message's text, links, image sources and markup; Roundcube's HTML
 * sanitising; remote-content blocking.  No filter, no inversion.  The only inline-style
 * edits are for the rare element whose own style says "!important" (a stylesheet cannot
 * beat that); they are recorded and undone in the original view.  Theme switches are
 * CSS-only except for those elements, which are updated in the same task (MutationObserver
 * microtask, before the next paint).
 */
(function () {
  'use strict';

  var rc = window.rcmail;
  var root = document.documentElement;
  var box = document.getElementById('messagebody');
  if (!box || !rc || (rc.env && rc.env.action === 'print')) return;

  var COOKIE = 'fmMailView';
  var LIMIT = 3000;          /* more elements than this: leave the mail as designed */
  var MIN_RATIO = 4.5;       /* WCAG AA for text */
  var SURFACE = 0.0085;      /* relative luminance of the dark reading surface (#0D1828) */
  var TINT = 0.012;          /* … of a token tint on it */
  var BORDER_TAGS = { DIV: 1, P: 1, TABLE: 1, TR: 1, TD: 1, TH: 1, HR: 1, BLOCKQUOTE: 1 };
  var SIDES = ['Top', 'Right', 'Bottom', 'Left'];
  var FG_TOKEN = { ink: 'var(--label)', mute: 'var(--label-2)', abyss: 'var(--fm-abyss)', 'hue-blue': 'var(--accent-text)',
    'hue-red': 'var(--danger)', 'hue-green': 'var(--success)', 'hue-gold': 'var(--flag)', 'hue-other': 'var(--label-2)' };
  var BG_TOKEN = { paper: 'transparent', tint: 'var(--fill-field)', 'wash-blue': 'var(--wash-blue)', 'wash-red': 'var(--wash-red)',
    'wash-green': 'var(--wash-green)', 'wash-gold': 'var(--wash-gold)', 'wash-other': 'var(--fill-field)' };

  /* ----------------------------------------------------------- colours -- */
  function parse(v) {                       /* computed colours: rgb(...) / rgba(...) */
    var m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?/.exec(String(v || '').trim().toLowerCase());
    if (!m) return null;
    var a = m[4] === undefined ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    return a < 0.5 ? null : [+m[1], +m[2], +m[3]];
  }
  function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function ratio(a, b) { return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function sat(c) { var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; }
  function perceived(c) { return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255; }
  function hueName(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b), h;
    if (!d) return 'other';
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 20 || h >= 340) return 'red';
    if (h < 70) return 'gold';
    if (h < 170) return 'green';
    if (h < 260) return 'blue';
    return 'other';
  }
  /* light backgrounds that are drawn as paper on a dark surface; anything darker or
     more saturated than this is brand colour and stays */
  function bgClass(c) {
    var l = perceived(c), s = sat(c);
    if (s < 0.1 && l >= 0.94) return 'paper';
    if (s < 0.12 && l >= 0.82) return 'tint';
    if (l >= 0.78) return 'wash-' + hueName(c);
    return null;
  }
  function hasText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return true;
    return false;
  }
  function softBorder(c) { return !!c && sat(c) < 0.15 && perceived(c) >= 0.6; }

  /* ------------------------------------------------------------ measure -- */
  var fixes = [];                          /* inline-!important elements: [el, [[prop, value]…], original style] */

  function measure(part) {
    var all = part.getElementsByTagName('*');
    if (all.length > LIMIT) return { kind: 'designed', skipped: true };
    var els = [part], i, el, cs, r;
    for (i = 0; i < all.length; i++) els.push(all[i]);

    /* reads only, against the author's own look (original view = white sheet, black text) */
    var view = box.getAttribute('data-fm-view');
    box.setAttribute('data-fm-view', 'original');
    var idx = new Map(), rec = [];
    for (i = 0; i < els.length; i++) {
      el = els[i]; cs = getComputedStyle(el); idx.set(el, i);
      r = { bg: parse(cs.backgroundColor), img: cs.backgroundImage !== 'none', fg: parse(cs.color), text: hasText(el), bd: false };
      if (BORDER_TAGS[el.tagName]) {
        for (var s = 0; s < 4 && !r.bd; s++) {
          if (cs['border' + SIDES[s] + 'Style'] !== 'none' && parseFloat(cs['border' + SIDES[s] + 'Width']) > 0) r.bd = softBorder(parse(cs['border' + SIDES[s] + 'Color']));
        }
      }
      rec.push(r);
    }
    box.setAttribute('data-fm-view', view);

    /* the colour each element is drawn on, after adaptation (-1 = a picture) */
    var back = [], under = [], brand = 0, picture = false;
    for (i = 0; i < els.length; i++) {
      r = rec[i];
      var p = idx.get(els[i].parentNode), inherited = p === undefined ? SURFACE : back[p];
      under[i] = p === undefined ? false : under[p];
      if (r.img) { picture = true; back[i] = -1; }
      else if (r.bg) {
        r.bgMark = bgClass(r.bg);
        if (r.bgMark) { back[i] = TINT; under[i] = false; } else { back[i] = lum(r.bg); under[i] = true; brand++; }
      } else back[i] = inherited;
      /* text on the mail's own brand colour (buttons, banners) is the author's call: only
         repair it when it is practically invisible; on adapted surfaces the AA floor applies */
      if (r.text && r.fg && back[i] >= 0 && ratio(lum(r.fg), back[i]) < (under[i] ? 2 : MIN_RATIO)) {
        if (back[i] >= 0.18) r.fgMark = 'abyss';
        else if (sat(r.fg) < 0.2) r.fgMark = lum(r.fg) < 0.1 ? 'ink' : 'mute';
        else r.fgMark = 'hue-' + hueName(r.fg);
      }
    }

    /* writes */
    for (i = 0; i < els.length; i++) {
      r = rec[i]; el = els[i];
      var props = [];
      if (r.bgMark) { el.setAttribute('data-fm-bg', r.bgMark); if (el.style && (el.style.getPropertyPriority('background-color') || el.style.getPropertyPriority('background'))) props.push(['background-color', BG_TOKEN[r.bgMark]]); }
      if (r.fgMark) { el.setAttribute('data-fm-fg', r.fgMark); if (el.style && el.style.getPropertyPriority('color')) props.push(['color', FG_TOKEN[r.fgMark]]); }
      if (r.bd) el.setAttribute('data-fm-bd', 'soft');
      if (props.length) fixes.push([el, props, el.getAttribute('style')]);
    }
    return { kind: (brand >= 2 || picture) ? 'designed' : 'text' };
  }

  /* ---------------------------------------------------------- adaptation -- */
  var applied = false;
  function applyFixes() {
    if (applied) return;
    applied = true;
    fixes.forEach(function (f) { f[1].forEach(function (p) { f[0].style.setProperty(p[0], p[1], 'important'); }); });
  }
  function revertFixes() {
    if (!applied) return;
    applied = false;
    fixes.forEach(function (f) { f[0].setAttribute('style', f[2]); });
  }

  /* -------------------------------------------------------------- views -- */
  var kind = 'plain', bar = null, buttons = [];
  function preferred() {
    var v = rc.get_cookie && rc.get_cookie(COOKIE);
    return v === 'original' || v === 'dark' ? v : 'smart';
  }
  function remember(v) {
    if (!rc.set_cookie) return;
    var d = new Date(); d.setFullYear(d.getFullYear() + 1);
    rc.set_cookie(COOKIE, v, d);
  }
  function label(name, fallback) {
    var t = rc.gettext ? rc.gettext(name) : '';
    return t && t !== name ? t : fallback;
  }
  function sync() {
    var view = box.getAttribute('data-fm-view'), dark = root.classList.contains('dark-mode');
    var tidy = view === 'smart' && kind === 'text';
    var adapt = view === 'original' || kind === 'plain' ? '' : (tidy ? 'always' : 'dark');
    if (adapt) box.setAttribute('data-fm-adapt', adapt); else box.removeAttribute('data-fm-adapt');
    if (tidy) box.setAttribute('data-fm-tidy', '1'); else box.removeAttribute('data-fm-tidy');
    if (adapt === 'always' || (adapt && dark)) applyFixes(); else revertFixes();
    var shown = !dark && view === 'dark' ? 'original' : view;
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === shown)); });
  }

  function control() {
    bar = document.createElement('div');
    bar.className = 'fm-mailview';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', label('furina_view_label', '邮件显示方式'));
    if (kind === 'designed') {
      var h = document.createElement('span');
      h.className = 'fm-mailview-hint';
      h.textContent = label('furina_view_designed', '设计型邮件 · 保留品牌色与版式');
      bar.appendChild(h);
    }
    [['smart', 'furina_view_smart', '智能适配'], ['dark', 'furina_view_dark', '深色适配'], ['original', 'furina_view_original', '原始样式']].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.view = o[0]; b.textContent = label(o[1], o[2]);
      b.addEventListener('click', function () { box.setAttribute('data-fm-view', o[0]); remember(o[0]); sync(); });
      bar.appendChild(b); buttons.push(b);
    });
    box.parentNode.insertBefore(bar, box);
  }

  /* -------------------------------------------------------------- init -- */
  var part = box.querySelector('.message-htmlpart');
  if (part) {
    box.setAttribute('data-fm-view', preferred());
    kind = measure(part).kind;
  } else if (!box.querySelector('.message-part')) {
    return;                                  /* encrypted / attachment-only: leave alone */
  }
  box.setAttribute('data-fm-kind', kind);
  if (!part) box.setAttribute('data-fm-view', 'smart');
  if (part) control();
  sync();
  if (fixes.length && window.MutationObserver) {
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
})();
