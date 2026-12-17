/* Preview-only controls. Not part of the theme. */
(function () {
  const root = document.documentElement;
  const page = document.body.dataset.page;
  const pages = [
    ['login.html', '登录页面'],
    ['mail-light.html', '浅色主界面'],
    ['mail-dark.html', '深色主界面'],
  ];
  const here = location.pathname.split('/').pop() || 'index.html';
  const el = document.createElement('details');
  el.className = 'pk';
  el.innerHTML = `
    <summary class="pk-pill" aria-label="预览控制">预览控制</summary>
    <div class="pk-panel" role="group" aria-label="预览控制">
      <p class="pk-note">仅用于预览，不属于主题</p>
      <nav class="pk-pages">${pages.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
      <label class="pk-row"><span>深色外观</span><input type="checkbox" data-k="theme"></label>
      <label class="pk-row"><span>减弱动态效果</span><input type="checkbox" data-k="motion"></label>
      <label class="pk-row"><span>降低透明度</span><input type="checkbox" data-k="transparency"></label>
      <label class="pk-row"><span>边缘折射 (Chromium)</span><input type="checkbox" data-k="refraction"></label>
      ${page === 'login' ? '<label class="pk-row"><span>演示登录失败</span><input type="checkbox" data-k="fail"></label>' : ''}
      ${page === 'mail' ? '<p class="pk-note">调整窗口宽度：≥1200 四栏 · 768–1199 三栏 · &lt;768 单栏</p>' : ''}
    </div>`;
  document.body.appendChild(el);

  const get = {
    theme: () => root.classList.contains('dark-mode'),
    motion: () => root.dataset.motion === 'reduced',
    transparency: () => root.dataset.transparency === 'reduced',
    refraction: () => root.dataset.refraction !== 'off',
    fail: () => root.dataset.demoFail === 'on',
  };
  const set = {
    theme: v => window.FMTheme ? window.FMTheme.set(v ? 'dark' : 'light') : root.classList.toggle('dark-mode', v),
    motion: v => v ? root.dataset.motion = 'reduced' : delete root.dataset.motion,
    transparency: v => { v ? root.dataset.transparency = 'reduced' : delete root.dataset.transparency; window.FMGlass && FMGlass.applyAll(); },
    refraction: v => { root.dataset.refraction = v ? 'on' : 'off'; window.FMGlass && FMGlass.applyAll(); },
    fail: v => root.dataset.demoFail = v ? 'on' : 'off',
  };
  el.querySelectorAll('input[data-k]').forEach(i => {
    i.checked = get[i.dataset.k]();
    i.addEventListener('change', () => set[i.dataset.k](i.checked));
  });
  if (!(window.FMGlass && FMGlass.isChromium)) {
    const r = el.querySelector('[data-k="refraction"]'); r.disabled = true; r.closest('label').title = '此浏览器不支持，已使用标准模糊';
  }
  document.addEventListener('fm:theme', () => { const i = el.querySelector('[data-k="theme"]'); if (i) i.checked = get.theme(); });
})();
