/**
 * Furina Mail — skin behaviour for Roundcube 1.7 (Elastic child skin)
 *
 * Purely presentational. It never changes a form's fields, a request or a
 * command; it only listens to Roundcube's own events and adds classes, CSS
 * custom properties and decorative elements. Nothing is stored: no username,
 * no password, no local storage. Every feature checks that its element exists,
 * so the same file runs on the main window and inside framed pages.
 *
 *  1. Glass      pointer sheen and Chromium-only edge refraction ([data-refract])
 *  2. Login      entrance, depth, password reveal, busy state, inline errors
 *  3. Rail       sliding selection indicator
 *  4. List       sliding selection highlight, scrolled bar hairline
 *  5. Theme      light ⇄ dark crossfade via the View Transitions API
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  var rc = window.rcmail;

  function mq(q) { return window.matchMedia && window.matchMedia(q).matches; }
  function reduceMotion() { return root.dataset.motion === 'reduced' || mq('(prefers-reduced-motion: reduce)'); }
  function reduceTransparency() { return mq('(prefers-reduced-transparency: reduce)') || mq('(prefers-contrast: more)'); }
  function cssNumber(name, fallback) {
    var v = parseFloat(getComputedStyle(root).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }
  function label(name, fallback) {
    var t = rc && rc.gettext ? rc.gettext(name) : '';
    return t && t !== name ? t : fallback;
  }
  function raf(fn) { return (window.requestAnimationFrame || setTimeout)(fn); }

  root.classList.add('fm-js');
  /* WebKit on macOS and every browser on iOS (all use WebKit there) */
  var isWebKit = /Apple/.test(navigator.vendor || '') ||
    (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent));
  if (isWebKit) root.classList.add('fm-safari');

  /* Input modality: html.fm-kbd after keyboard navigation, removed on pointer
     input. Lets focus rings that Roundcube triggers by script follow the user's
     real input instead of the browser's guess. */
  document.addEventListener('keydown', function (e) {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && /^(Tab|Arrow|Home|End|Page|Enter| )/.test(e.key)) root.classList.add('fm-kbd');
  }, true);
  document.addEventListener('pointerdown', function () { root.classList.remove('fm-kbd'); }, true);

  /* Roundcube 1.7 has no Chinese text for the theme switch; Elastic re-labels the
     button from 'darkmode'/'lightmode' on every toggle, so point those at the skin's
     own translations (skin localization can add labels but not replace core ones). */
  function syncThemeLabel() {
    if (!rc || !rc.labels || !rc.labels.furina_darkmode) return;
    ['darkmode', 'lightmode'].forEach(function (k) { rc.labels[k] = rc.labels['furina_' + k]; });
    var inner = document.querySelector('#taskmenu a.theme .inner');
    if (inner) inner.textContent = rc.labels[root.classList.contains('dark-mode') ? 'lightmode' : 'darkmode'];
  }
  syncThemeLabel();
  if (rc && rc.addEventListener) rc.addEventListener('init', syncThemeLabel);

  /* Reduce Motion also stops Roundcube's own jQuery animations (fades, slides) */
  function syncJQueryMotion() { if (window.jQuery && jQuery.fx) jQuery.fx.off = reduceMotion(); }
  syncJQueryMotion();
  if (window.matchMedia) {
    var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (rm.addEventListener) rm.addEventListener('change', syncJQueryMotion);
  }

  /* ------------------------------------------------------------ 1. Glass -- */
  var Glass = (function () {
    var target = null, px = 0, py = 0, queued = false;
    function paint() {
      queued = false;
      if (!target) return;
      var r = target.getBoundingClientRect();
      target.style.setProperty('--mx', (px - r.left) + 'px');
      target.style.setProperty('--my', (py - r.top) + 'px');
    }
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var el = e.target && e.target.closest ? e.target.closest('[data-sheen]') : null;
      if (el !== target) {
        if (target) target.style.setProperty('--sheen', '0');
        target = el;
        if (target) target.style.setProperty('--sheen', '1');
      }
      px = e.clientX; py = e.clientY;
      if (target && !queued) { queued = true; raf(paint); }
    }, { passive: true });

    var isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands &&
      navigator.userAgentData.brands.some(function (b) { return /Chromium/.test(b.brand); }));
    var NS = 'http://www.w3.org/2000/svg', defs = null, uid = 0;

    function ensureDefs() {
      if (defs) return defs;
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.style.position = 'absolute';
      defs = document.createElementNS(NS, 'defs');
      svg.appendChild(defs);
      body.appendChild(svg);
      return defs;
    }

    /* Displacement map: neutral in the centre; within `bezel` px of the rounded
       edge, pixels are pulled inward along the edge normal (squared falloff). */
    function buildMap(w, h, radius, bezel) {
      var s = 0.5;
      var cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      var ctx = c.getContext('2d');
      var img = ctx.createImageData(cw, ch);
      var hw = w / 2, hh = h / 2, r = Math.min(radius, hw, hh);
      for (var j = 0; j < ch; j++) {
        for (var i = 0; i < cw; i++) {
          var x = (i + .5) / s - hw, y = (j + .5) / s - hh;
          var qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
          var outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
          var d = -outside, dx = 0, dy = 0;
          if (d > 0 && d < bezel) {
            var t = 1 - d / bezel, m = t * t, nx, ny;
            if (qx > 0 && qy > 0) { var l = Math.hypot(qx, qy) || 1; nx = qx / l * Math.sign(x); ny = qy / l * Math.sign(y); }
            else if (qx > qy) { nx = Math.sign(x); ny = 0; } else { nx = 0; ny = Math.sign(y); }
            dx = -nx * m; dy = -ny * m;
          }
          var k = (j * cw + i) * 4;
          img.data[k] = 128 + dx * 127; img.data[k + 1] = 128 + dy * 127; img.data[k + 2] = 128; img.data[k + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return c.toDataURL();
    }

    function refract(el) {
      var rect = el.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      var radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      var bezel = parseFloat(el.dataset.bezel || 22);
      var scale = parseFloat(el.dataset.refract || 36) * cssNumber('--glass-refraction', 1);
      var id = el.dataset.refractId || ('fm-refract-' + (++uid));
      el.dataset.refractId = id;
      var d = ensureDefs(), f = d.querySelector('#' + id);
      if (f) f.remove();
      f = document.createElementNS(NS, 'filter');
      f.setAttribute('id', id);
      f.setAttribute('x', '0'); f.setAttribute('y', '0');
      f.setAttribute('width', rect.width); f.setAttribute('height', rect.height);
      f.setAttribute('filterUnits', 'userSpaceOnUse');
      f.setAttribute('primitiveUnits', 'userSpaceOnUse');
      f.setAttribute('color-interpolation-filters', 'sRGB');
      var im = document.createElementNS(NS, 'feImage');
      im.setAttribute('href', buildMap(rect.width, rect.height, radius, bezel));
      im.setAttribute('x', '0'); im.setAttribute('y', '0');
      im.setAttribute('width', rect.width); im.setAttribute('height', rect.height);
      im.setAttribute('preserveAspectRatio', 'none');
      im.setAttribute('result', 'map');
      var dm = document.createElementNS(NS, 'feDisplacementMap');
      dm.setAttribute('in', 'SourceGraphic'); dm.setAttribute('in2', 'map');
      dm.setAttribute('scale', scale);
      dm.setAttribute('xChannelSelector', 'R'); dm.setAttribute('yChannelSelector', 'G');
      f.appendChild(im); f.appendChild(dm);
      d.appendChild(f);
      el.style.setProperty('--refract', 'url(#' + id + ')');
      el.classList.add('is-refracting');
    }
    function clear(el) {
      el.classList.remove('is-refracting');
      el.style.removeProperty('--refract');
    }
    function applyAll() {
      var on = isChromium && !reduceTransparency() && cssNumber('--glass-refraction', 1) > 0;
      document.querySelectorAll('[data-refract]').forEach(function (el) { on ? refract(el) : clear(el); });
    }
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(applyAll, 180); });
    if (document.readyState === 'complete') applyAll(); else window.addEventListener('load', applyAll);
    return { applyAll: applyAll };
  })();

  /* ------------------------------------------------------------ 2. Login -- */
  (function login() {
    var form = document.getElementById('login-form');
    if (!form || !body.classList.contains('task-login')) return;

    var panel = form.closest('.fm-panel') || form;
    var submit = document.getElementById('rcmloginsubmit');
    var pass = document.getElementById('rcmloginpwd');
    var errBox = panel.querySelector('.fm-login-error-text');
    /* The error reads with the fields it describes: place it above the button */
    var errWrap = panel.querySelector('.fm-login-error');
    var buttons = form.querySelector('.formbuttons');
    if (errWrap && buttons) buttons.parentNode.insertBefore(errWrap, buttons);

    /* Missing images degrade to the built-in water texture, never a broken icon */
    document.querySelectorAll('.fm-scene img').forEach(function (img) {
      function missing() { img.closest('.fm-plane').classList.add('is-missing'); }
      if (img.complete && !img.naturalWidth) missing(); else img.addEventListener('error', missing);
    });

    /* Entrance: wait for the background to decode, never longer than 700 ms */
    var done = false;
    function ready() { if (!done) { done = true; body.classList.add('fm-ready'); } }
    var bg = document.querySelector('.fm-bg img');
    if (bg && bg.decode) bg.decode().then(function () { raf(ready); }, function () { raf(ready); });
    else raf(ready);
    setTimeout(ready, 700);

    /* Roundcube cache-busts .png but not .jpg, and static.php caches for 7 days.
       Compare the validator (Last-Modified, else ETag) of the copy in the browser
       cache with the server's current one. Unchanged costs one 304; if the file
       was replaced, load it under a new URL so it shows now, not next week. */
    if (bg && window.fetch && /\.jpe?g$/i.test(bg.getAttribute('src').split('?')[0])) {
      window.addEventListener('load', function () { revalidate(bg); });
    }
    function validator(r) {
      if (!r || !r.ok) return '';
      if (r.body && r.body.cancel) r.body.cancel().catch(function () {});
      return r.headers.get('Last-Modified') || r.headers.get('ETag') || '';
    }
    function revalidate(img) {
      var url = img.currentSrc || img.src;
      var opts = function (mode) { return { cache: mode, credentials: 'same-origin' }; };
      var cached = '';
      /* Sequential on purpose: read the cached copy before revalidation replaces it */
      fetch(url, opts('force-cache'))
        .then(validator, function () { return ''; })
        .then(function (v) { cached = v; return fetch(url, opts('no-cache')); })
        .then(validator, function () { return ''; })
        .then(function (fresh) {
          if (cached && fresh && fresh !== cached) {
            img.src = url.split('?')[0] + '?v=' + encodeURIComponent(fresh.replace(/\W+/g, ''));
          }
        })
        .catch(function () {});
    }

    /* Depth: planes drift a few pixels against the pointer; the panel stays put */
    var planes = [].slice.call(document.querySelectorAll('.fm-plane[data-depth]'));
    var nx = 0, ny = 0, queued = false;
    function paint() {
      queued = false;
      var k = reduceMotion() ? 0 : cssNumber('--parallax-strength', 1);
      planes.forEach(function (p) {
        var d = parseFloat(p.dataset.depth) * k;
        p.style.translate = (-nx * d).toFixed(2) + 'px ' + (-ny * d * .6).toFixed(2) + 'px';
      });
      root.style.setProperty('--rim-angle', (140 + nx * 14 * Math.min(k, 1)).toFixed(1) + 'deg');
    }
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      nx = e.clientX / innerWidth * 2 - 1;
      ny = e.clientY / innerHeight * 2 - 1;
      if (!queued) { queued = true; raf(paint); }
    }, { passive: true });

    /* The visible caption names each field, so the duplicate placeholder goes */
    form.querySelectorAll('td.input input.form-control').forEach(function (input) {
      if (input.getAttribute('placeholder')) input.removeAttribute('placeholder');
    });

    /* Password reveal: a real button, labelled, never submits */
    if (pass) {
      var reveal = document.createElement('button');
      reveal.type = 'button';
      reveal.className = 'fm-reveal';
      reveal.setAttribute('aria-pressed', 'false');
      reveal.setAttribute('aria-label', label('furina_show_password', 'Show password'));
      reveal.setAttribute('aria-controls', 'rcmloginpwd');
      var eye = document.createElement('i'); eye.setAttribute('aria-hidden', 'true'); reveal.appendChild(eye);
      (pass.closest('td') || pass.parentNode).appendChild(reveal);
      reveal.addEventListener('click', function () {
        var show = pass.type === 'password';
        pass.type = show ? 'text' : 'password';
        reveal.setAttribute('aria-pressed', String(show));
        reveal.setAttribute('aria-label', show ? label('furina_hide_password', 'Hide password') : label('furina_show_password', 'Show password'));
        pass.focus({ preventScroll: true });
      });
      /* Never post a visible password field type (password managers rely on it) */
      form.addEventListener('submit', function () { pass.type = 'password'; reveal.setAttribute('aria-pressed', 'false'); }, true);
    }

    /* Busy state: label fades, spinner appears, width stays */
    if (submit) {
      /* The button's own text node stays (it is its accessible name); only a spinner is added */
      var s = document.createElement('span'); s.className = 'fm-spinner'; s.setAttribute('aria-hidden', 'true');
      submit.appendChild(s);
      form.addEventListener('submit', function () {
        submit.setAttribute('aria-busy', 'true');
        submit.setAttribute('aria-label', label('furina_signing_in', 'Signing in…'));
        body.classList.add('fm-submitting');
      });
      /* Back/forward cache: a restored page must not stay busy */
      window.addEventListener('pageshow', function (e) {
        if (!e.persisted) return;
        submit.removeAttribute('aria-busy'); submit.removeAttribute('aria-label'); submit.disabled = false;
        body.classList.remove('fm-submitting');
      });
    }

    /* Errors: Roundcube's own message is mirrored into the panel. The text is
       read from the toast Roundcube has already rendered (textContent, no HTML
       parsing here). Only a toast that was mirrored successfully is hidden; if
       anything fails, Roundcube's native toast stays as the fallback. */
    var errWrapEl = panel.querySelector('.fm-login-error');
    function messageText(p) {
      var el = p.object && (p.object.jquery ? p.object[0] : p.object);
      var text = el && el.textContent ? el.textContent : '';
      if (!text && typeof p.message === 'string' && p.message.indexOf('<') === -1) text = p.message;
      return text.replace(/\s+/g, ' ').trim();
    }
    function showError(p) {
      var text = messageText(p);
      if (!errBox || !errWrapEl || !text) return false;
      errBox.textContent = text;
      panel.classList.add('fm-has-error');
      panel.classList.remove('fm-shaking'); void panel.offsetWidth;
      if (!reduceMotion()) panel.classList.add('fm-shaking');
      /* Hidden only if the inline copy is really on screen */
      return errWrapEl.getClientRects().length > 0 && getComputedStyle(errWrapEl).visibility !== 'hidden';
    }
    function clearError() { panel.classList.remove('fm-has-error', 'fm-shaking'); }
    form.querySelectorAll('input').forEach(function (i) { i.addEventListener('input', clearError); });
    form.addEventListener('submit', clearError);

    if (rc && rc.addEventListener && errBox) {
      rc.addEventListener('message', function (p) {
        if (!p || (p.type !== 'error' && p.type !== 'warning')) return;
        var mirrored = false;
        try { mirrored = showError(p); } catch (e) { mirrored = false; }
        var el = p.object && (p.object.jquery ? p.object[0] : p.object);
        if (mirrored && el && el.classList) {
          el.classList.add('fm-mirrored');
          el.removeAttribute('role');          /* the panel's own alert region announces it */
        }
      });
    }
  })();

  /* ------------------------------------------------------------- 3. Rail -- */
  (function rail() {
    var menu = document.getElementById('taskmenu');
    var ind = menu && menu.querySelector('.fm-nav-indicator');
    if (!ind) return;
    var TASKS = 'a:not(.compose):not(.theme):not(.about):not(.logout)';

    function place(a, animate) {
      if (!a || !a.offsetParent) { ind.style.setProperty('--ind-o', '0'); return; }
      if (!animate) ind.style.transition = 'none';
      ind.style.setProperty('--ind-y', (a.offsetTop + (a.offsetHeight - ind.offsetHeight) / 2) + 'px');
      ind.style.setProperty('--ind-o', '1');
      if (!animate) { void ind.offsetWidth; ind.style.transition = ''; }
    }
    function current() {
      var a = menu.querySelector(TASKS + '.selected');
      return a && !a.closest('.special-buttons') ? a : null;
    }
    place(current(), false);
    /* Elastic finishes the rail layout on init/load; place again once it has */
    window.addEventListener('load', function () { place(current(), false); });
    if (rc && rc.addEventListener) rc.addEventListener('init', function () { raf(function () { place(current(), false); }); });
    /* Clicking a task moves the indicator before the page changes */
    menu.addEventListener('click', function (e) {
      var a = e.target.closest(TASKS);
      if (a && !a.closest('.special-buttons') && !a.classList.contains('selected')) place(a, true);
    });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { place(current(), false); }, 120); });
  })();

  /* ------------------------------------------------------------- 4. List -- */
  (function list() {
    var layoutList = document.getElementById('layout-list');
    if (!layoutList || !rc || !rc.addEventListener) return;
    /* The list's own scroller (the search options panel is a .scroller too) */
    var scroller = layoutList.querySelector(':scope > .scroller:not(.searchoptions)');

    /* Hairline under the glass bar once content scrolls beneath it */
    if (scroller) {
      scroller.addEventListener('scroll', function () {
        layoutList.classList.toggle('fm-scrolled', scroller.scrollTop > 2);
      }, { passive: true });
    }

    var hl = null, table = null;
    function ensure() {
      table = document.getElementById('messagelist');
      if (!table || !scroller) return false;
      if (!hl) {
        hl = document.createElement('div');
        hl.className = 'fm-row-highlight no-anim';
        hl.setAttribute('aria-hidden', 'true');
        if (getComputedStyle(scroller).position === 'static') scroller.style.position = 'relative';
        scroller.insertBefore(hl, scroller.firstChild);
      }
      return true;
    }
    var lastRow = null;
    function update() {
      if (!ensure()) return;
      var rows = table.querySelectorAll('tbody tr.selected');
      /* One selected row slides; several keep their own backgrounds */
      if (rows.length !== 1 || reduceMotion()) {
        table.classList.remove('fm-hl'); hl.classList.remove('is-on'); lastRow = null; return;
      }
      var row = rows[0];
      var animate = !!lastRow && lastRow !== row && lastRow.isConnected;
      hl.classList.toggle('no-anim', !animate);
      hl.style.setProperty('--hl-y', (table.offsetTop + row.offsetTop) + 'px');
      hl.style.setProperty('--hl-h', row.offsetHeight + 'px');
      hl.classList.add('is-on');
      table.classList.add('fm-hl');
      lastRow = row;
    }
    rc.addEventListener('init', function () {
      var ml = rc.message_list;
      if (!ml || !ml.addEventListener) return;
      ml.addEventListener('select', function () { raf(update); });
      ml.addEventListener('listupdate', function () { lastRow = null; raf(update); });
    });
    rc.addEventListener('listupdate', function () { lastRow = null; raf(update); });
    if (window.ResizeObserver && scroller) new ResizeObserver(function () { lastRow = null; update(); }).observe(scroller);
  })();

  /* ------------------------------------------------------------ 5. Theme -- */
  (function theme() {
    if (!document.startViewTransition) return;   // Elastic's toggle works as before
    var passing = false;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('#taskmenu a.theme');
      if (!a || passing || reduceMotion()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      root.classList.add('fm-theme-switching');
      var vt = document.startViewTransition(function () {
        passing = true;
        try { a.click(); } finally { passing = false; }
      });
      vt.finished.then(function () { root.classList.remove('fm-theme-switching'); }, function () { root.classList.remove('fm-theme-switching'); });
    }, true);
  })();

  window.FurinaMail = { refreshGlass: Glass.applyAll };
})();
