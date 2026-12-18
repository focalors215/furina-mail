/**
 * Furina Mail — reading view: smart body adaptation for Roundcube 1.7 (Elastic child skin)
 *
 * Runs inside the preview frame / message page only (needs #messagebody). It reads
 * the already-sanitised message DOM and decides what kind of body it is:
 *
 *   plain    text/plain, rendered by Roundcube as .message-part
 *   simple   ordinary HTML: paragraphs, links, quotes, neutral tables, white inline backgrounds
 *   complex  designed HTML: <style> blocks, layout tables, brand backgrounds, banners
 *
 * The verdict goes on #messagebody as data-fm-kind, the chosen view as data-fm-view
 * ("smart" or "original"). For simple mail only, presentation hooks (data-fm-*)
 * are added to elements that carry inline white backgrounds or low-contrast
 * colours; reading.css turns them into design tokens. The message's text, links,
 * images, markup and Roundcube's HTML sanitising are not touched, no remote
 * resource is requested, and nothing here changes with the theme: light/dark
 * switches are pure CSS (variables), so there is no repaint pass and no flash.
 * The view choice is kept in a cookie, like Elastic's own colorMode.
 */
(function () {
  'use strict';

  var rc = window.rcmail;
  var root = document.documentElement;
  var box = document.getElementById('messagebody');
  if (!box || !rc || (rc.env && rc.env.action === 'print')) return;

  var COOKIE = 'fmMailView';
  var LIMIT = 4000;               /* more elements than this: treat as designed mail */
  var SURFACE_LIGHT = 1;          /* relative luminance of the light reading surface (#FFFFFF) */
  var SURFACE_DARK = 0.0085;      /* … and of the dark one (#0D1828) */

  var NAMES = { black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080', silver: '#c0c0c0',
    red: '#ff0000', maroon: '#800000', blue: '#0000ff', navy: '#000080', green: '#008000', lime: '#00ff00',
    teal: '#008080', purple: '#800080', orange: '#ffa500', yellow: '#ffff00', gold: '#ffd700',
    brown: '#a52a2a', pink: '#ffc0cb', whitesmoke: '#f5f5f5', gainsboro: '#dcdcdc', lightgray: '#d3d3d3',
    lightgrey: '#d3d3d3', dimgray: '#696969', darkgray: '#a9a9a9', ivory: '#fffff0', snow: '#fffafa' };

  /* ----------------------------------------------------------- colours -- */
  function parse(v) {
    if (!v) return null;
    v = String(v).trim().toLowerCase();
    if (!v || v === 'transparent' || v === 'inherit' || v === 'initial' || v === 'currentcolor') return null;
    if (NAMES[v]) v = NAMES[v];
    var m = /^#([0-9a-f]{3})$/.exec(v);
    if (m) return [0, 1, 2].map(function (i) { return parseInt(m[1][i] + m[1][i], 16); });
    m = /^#([0-9a-f]{6})/.exec(v);
    if (m) return [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); });
    m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?/.exec(v);
    if (m) {
      var a = m[4] === undefined ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      if (a < 0.5) return null;
      return [+m[1], +m[2], +m[3]];
    }
    return undefined;              /* unknown syntax */
  }
  function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function ratio(a, b) { return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function sat(c) { var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; }
  function hueName(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b), h;
    if (!d) return 'gray';
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 20 || h >= 340) return 'red';
    if (h < 70) return 'gold';
    if (h < 170) return 'green';
    if (h < 260) return 'blue';
    return 'other';
  }

  /* ----------------------------------------------------------- classify -- */
  function elementColors(el) {
    var s = el.style || {};
    var bg = parse(s.backgroundColor || el.getAttribute('bgcolor'));
    var fg = parse(s.color || (el.tagName === 'FONT' ? el.getAttribute('color') : null));
    var img = /url\(|gradient/i.test(s.backgroundImage || '') || el.hasAttribute('background');
    return { bg: bg, fg: fg, img: !!img };
  }
  function declaredWidth(el) {
    var w = parseInt(el.getAttribute('width') || (el.style && el.style.width) || '0', 10);
    return isNaN(w) ? 0 : w;
  }
  function neutralBg(c) {           /* 'paper' | 'tint' | null (keep) */
    var l = (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255, s = sat(c);
    if (s < 0.1 && l >= 0.94) return 'paper';
    if (s < 0.12 && l >= 0.82) return 'tint';
    return null;
  }

  function classify(part) {
    var els = part.getElementsByTagName('*');
    if (els.length > LIMIT) return { kind: 'complex', els: [] };
    var score = 0, brand = 0, imgs = 0, list = [], i, el, c, tag, depth;
    if (part.querySelector('style')) score += 3;
    if (part.querySelector('table table')) score += 3;
    for (i = 0; i < els.length; i++) {
      el = els[i]; tag = el.tagName;
      c = elementColors(el);
      if (c.img) score += 3;
      if (c.bg && !neutralBg(c.bg)) brand++;
      if (tag === 'IMG') {
        imgs++;
        if (declaredWidth(el) >= 400) score += 2;
      }
      if (tag === 'TABLE' && el.getAttribute('role') === 'presentation' && declaredWidth(el) >= 500) score += 2;
      if (c.bg || c.fg) list.push([el, c]);
    }
    if (imgs >= 4) score += 1;
    score += Math.min(brand, 2) * 2;
    return { kind: score >= 3 ? 'complex' : 'simple', els: list };
  }

  /* ------------------------------------------------------------- marks -- */
  function mark(list) {
    for (var i = 0; i < list.length; i++) {
      var el = list[i][0], c = list[i][1], bg = c.bg, fg = c.fg;
      if (bg) {
        var n = neutralBg(bg);
        if (n) el.setAttribute('data-fm-bg', n); else el.setAttribute('data-fm-keep', '');
      }
      if (fg && !(el.closest && el.closest('[data-fm-keep]'))) {
        var s = sat(fg), l = lum(fg);
        if (s < 0.15) {
          el.setAttribute('data-fm-fg', (l >= 0.08 && l < 0.5) ? 'mute' : 'ink');
        } else {
          var lift = [];
          if (ratio(l, SURFACE_LIGHT) < 4.5) lift.push('light');
          if (ratio(l, SURFACE_DARK) < 4.5) lift.push('dark');
          if (lift.length) { el.setAttribute('data-fm-lift', lift.join(' ')); el.setAttribute('data-fm-hue', hueName(fg)); }
        }
      }
    }
  }

  /* -------------------------------------------------------------- view -- */
  function preferred() { return rc.get_cookie && rc.get_cookie(COOKIE) === 'original' ? 'original' : 'smart'; }
  function remember(v) {
    if (!rc.set_cookie) return;
    var d = new Date(); d.setFullYear(d.getFullYear() + 1);
    rc.set_cookie(COOKIE, v, d);
  }
  function label(name, fallback) {
    var t = rc.gettext ? rc.gettext(name) : '';
    return t && t !== name ? t : fallback;
  }

  function control(kind) {
    var bar = document.createElement('div');
    bar.className = 'fm-mailview';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', label('furina_view_label', '邮件显示方式'));
    var hint = kind === 'complex' ? label('furina_view_designed', '设计型邮件 · 保留原版式') : '';
    if (hint) {
      var h = document.createElement('span');
      h.className = 'fm-mailview-hint';
      h.textContent = hint;
      bar.appendChild(h);
    }
    var btns = [['smart', label('furina_view_smart', '智能适配')], ['original', label('furina_view_original', '原始样式')]].map(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.view = o[0]; b.textContent = o[1];
      b.addEventListener('click', function () { set(o[0]); remember(o[0]); });
      bar.appendChild(b);
      return b;
    });
    function set(v) {
      box.setAttribute('data-fm-view', v);
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === v)); });
    }
    box.parentNode.insertBefore(bar, box);
    set(box.getAttribute('data-fm-view'));
  }

  /* -------------------------------------------------------------- init -- */
  var part = box.querySelector('.message-htmlpart');
  var kind = 'plain', list = [];
  if (part) {
    var r = classify(part);
    kind = r.kind; list = r.els;
  } else if (!box.querySelector('.message-part')) {
    return;                         /* encrypted / attachment-only: leave alone */
  }
  box.setAttribute('data-fm-kind', kind);
  box.setAttribute('data-fm-view', preferred());
  if (kind === 'simple') mark(list);
  if (part) control(kind);
})();
