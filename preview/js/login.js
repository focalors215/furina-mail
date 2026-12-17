/* Furina Mail — login scene behaviour (preview build).
   In the real skin the form posts to Roundcube unchanged; only the loading
   state, password reveal, depth and light are added. Nothing is stored. */
(function () {
  const root = document.documentElement;
  const body = document.body;
  const form = document.getElementById('login-form');
  const user = document.getElementById('rcmloginuser');
  const pass = document.getElementById('rcmloginpwd');
  const submit = document.getElementById('rcmloginsubmit');
  const errText = document.querySelector('.login-error-text');
  const reveal = document.querySelector('.reveal');
  const planes = [...document.querySelectorAll('.scene-plane[data-depth]')];

  /* ---- Entrance: wait for the background to decode, never longer than 700ms */
  function ready() { if (!body.classList.contains('is-ready')) body.classList.add('is-ready'); }
  const probe = new Image();
  probe.onload = probe.onerror = () => requestAnimationFrame(ready);
  probe.src = 'img/background.jpg';
  setTimeout(ready, 700);

  /* ---- Depth: background and character drift a few pixels against the pointer */
  let nx = 0, ny = 0, queued = false;
  function strength() { return parseFloat(getComputedStyle(root).getPropertyValue('--parallax-strength')) || 0; }
  function paint() {
    queued = false;
    const k = strength();
    for (const p of planes) {
      const d = parseFloat(p.dataset.depth) * k;
      p.style.translate = `${(-nx * d).toFixed(2)}px ${(-ny * d * .6).toFixed(2)}px`;
    }
    root.style.setProperty('--rim-angle', `${(140 + nx * 14).toFixed(1)}deg`);
  }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    nx = e.clientX / innerWidth * 2 - 1;
    ny = e.clientY / innerHeight * 2 - 1;
    if (!queued) { queued = true; requestAnimationFrame(paint); }
  }, { passive: true });

  /* ---- Password reveal */
  reveal.addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(show));
    reveal.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    reveal.querySelector('use').setAttribute('href', show ? '#i-eyeoff' : '#i-eye');
    pass.focus({ preventScroll: true });
  });

  /* ---- Errors */
  function showError(msg, field) {
    errText.textContent = msg;
    form.classList.add('is-error');
    form.classList.remove('is-shaking'); void form.offsetWidth; form.classList.add('is-shaking');
    (field || user).focus();
  }
  function clearError() { form.classList.remove('is-error', 'is-shaking'); }
  [user, pass].forEach(i => i.addEventListener('input', clearError));

  function setBusy(on) {
    submit.setAttribute('aria-busy', String(on));
    submit.disabled = on;
    user.readOnly = pass.readOnly = on;
  }

  /* ---- Submit (preview: simulated; the skin lets Roundcube post normally) */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!user.value.trim()) return showError('请输入用户名。', user);
    if (!pass.value) return showError('请输入密码。', pass);
    clearError();
    setBusy(true);
    const fail = root.dataset.demoFail === 'on';
    setTimeout(() => {
      if (fail) {
        setBusy(false);
        pass.value = '';
        showError('登录失败。请检查用户名和密码后重试。', pass);
        return;
      }
      pass.value = '';
      location.href = root.classList.contains('dark-mode') ? 'mail-dark.html' : 'mail-light.html';
    }, 1200);
  });

  /* ---- Theme switch for the preview kit (Elastic uses the same cookie) */
  window.FMTheme = {
    set(mode) {
      const apply = () => { root.classList.toggle('dark-mode', mode === 'dark'); };
      if (document.startViewTransition && root.dataset.motion !== 'reduced') document.startViewTransition(apply); else apply();
      document.dispatchEvent(new Event('fm:theme'));
    }
  };
})();
