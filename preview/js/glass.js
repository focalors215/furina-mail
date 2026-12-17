/* Furina Mail — Liquid Glass behaviour
   1. Pointer sheen:  elements with [data-sheen] get --mx/--my/--sheen, rAF-throttled.
   2. Edge refraction: elements with [data-refract] get an SVG displacement map that
      bends the backdrop near the rounded edge (Chromium only; others keep plain blur). */
(function () {
  const root = document.documentElement;
  const reduceMotion = () => root.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reduceTransparency = () => root.dataset.transparency === 'reduced' || matchMedia('(prefers-reduced-transparency: reduce)').matches;

  /* ---------- 1. Pointer sheen ---------- */
  let target = null, px = 0, py = 0, queued = false;
  function paint() {
    queued = false;
    if (!target) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--mx', (px - r.left) + 'px');
    target.style.setProperty('--my', (py - r.top) + 'px');
  }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-sheen]');
    if (el !== target) {
      if (target) target.style.setProperty('--sheen', '0');
      target = el;
      if (target) target.style.setProperty('--sheen', '1');
    }
    px = e.clientX; py = e.clientY;
    if (target && !queued) { queued = true; requestAnimationFrame(paint); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (target) target.style.setProperty('--sheen', '0'); target = null; });

  /* ---------- 2. Edge refraction (progressive enhancement) ---------- */
  const isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands &&
    navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand)));
  const NS = 'http://www.w3.org/2000/svg';
  let defs = null, uid = 0;

  function ensureDefs() {
    if (defs) return defs;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    defs = document.createElementNS(NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  /* Displacement map: neutral (128,128) in the centre; near the edge, pixels are
     pulled inward along the edge normal with a squared falloff — like a lens rim. */
  function buildMap(w, h, radius, bezel) {
    const s = 0.5; // half resolution is plenty; the filter scales it up
    const cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(cw, ch);
    const hw = w / 2, hh = h / 2, r = Math.min(radius, hw, hh);
    for (let j = 0; j < ch; j++) {
      for (let i = 0; i < cw; i++) {
        const x = (i + .5) / s - hw, y = (j + .5) / s - hh;
        const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
        const outside = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
        const d = -outside; // distance inside the edge
        let dx = 0, dy = 0;
        if (d > 0 && d < bezel) {
          const t = 1 - d / bezel, m = t * t;
          let nx, ny;
          if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l * Math.sign(x); ny = qy / l * Math.sign(y); }
          else if (qx > qy) { nx = Math.sign(x); ny = 0; } else { nx = 0; ny = Math.sign(y); }
          dx = -nx * m; dy = -ny * m;
        }
        const k = (j * cw + i) * 4;
        img.data[k] = 128 + dx * 127; img.data[k + 1] = 128 + dy * 127; img.data[k + 2] = 128; img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function refract(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    const cs = getComputedStyle(el);
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const bezel = parseFloat(el.dataset.bezel || 22);
    const scale = parseFloat(el.dataset.refract || 36);
    const id = el.dataset.refractId || ('lg-refract-' + (++uid));
    el.dataset.refractId = id;
    const d = ensureDefs();
    let f = d.querySelector('#' + id);
    if (f) f.remove();
    f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('x', '0'); f.setAttribute('y', '0');
    f.setAttribute('width', rect.width); f.setAttribute('height', rect.height);
    f.setAttribute('filterUnits', 'userSpaceOnUse');
    f.setAttribute('primitiveUnits', 'userSpaceOnUse');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    const im = document.createElementNS(NS, 'feImage');
    im.setAttribute('href', buildMap(rect.width, rect.height, radius, bezel));
    im.setAttribute('x', '0'); im.setAttribute('y', '0');
    im.setAttribute('width', rect.width); im.setAttribute('height', rect.height);
    im.setAttribute('preserveAspectRatio', 'none');
    im.setAttribute('result', 'map');
    const dm = document.createElementNS(NS, 'feDisplacementMap');
    dm.setAttribute('in', 'SourceGraphic'); dm.setAttribute('in2', 'map');
    dm.setAttribute('scale', scale);
    dm.setAttribute('xChannelSelector', 'R'); dm.setAttribute('yChannelSelector', 'G');
    f.append(im, dm);
    d.appendChild(f);
    el.style.setProperty('--refract', `url(#${id})`);
    el.classList.add('is-refracting');
  }

  function clear(el) {
    el.classList.remove('is-refracting');
    el.style.removeProperty('--refract');
  }

  function applyAll() {
    const enabled = isChromium && root.dataset.refraction !== 'off' && !reduceTransparency();
    document.querySelectorAll('[data-refract]').forEach(el => enabled ? refract(el) : clear(el));
  }

  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(applyAll, 180); });
  window.FMGlass = { applyAll, isChromium, reduceMotion, reduceTransparency };
  if (document.readyState === 'complete') applyAll(); else window.addEventListener('load', applyAll);
})();
