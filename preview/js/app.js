/* Furina Mail — interactive preview of the main interface.
   Behaviour here is a stand-in for Roundcube's own (rcmail); the skin only adds
   motion and the glass layer on top of Roundcube's real commands. */
(function () {
  'use strict';
  const D = window.FM_DATA;
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (n, cls = 'i') => `<svg class="${cls}"><use href="#i-${n}"/></svg>`;
  const reduced = () => root.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
  const narrow = () => innerWidth < 768;
  const compact = () => innerWidth < 1200;

  const state = { task: 'mail', folder: 'INBOX', selected: null, multi: new Set(), query: '', scope: 'subject', selectMode: false, onlyUnread: false };

  /* ---------- helpers ---------- */
  const grads = [['#79C6EE', '#1D5AD1'], ['#D6BA82', '#8A6A2A'], ['#8FD3F4', '#2C66DA'], ['#B7A6F0', '#4B4FC4'], ['#7FD1B9', '#1E7A6A'], ['#F2B8A0', '#B4523A']];
  function photo(name, cls = 'contactphoto') {
    let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    const [a, b] = grads[h % grads.length];
    return `<span class="${cls}" style="--c1:${a};--c2:${b}" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`;
  }
  const msgs = () => D.messages[state.folder] || (D.messages[state.folder] = []);
  const findMsg = id => msgs().find(m => m.id === id);
  const unreadIn = f => (D.messages[f] || []).filter(m => m.unread).length;
  const folderName = id => { let n = id; (function walk(a) { a.forEach(f => { if (f.id === id) n = f.name; if (f.children) walk(f.children); }); })(D.folders); return n; };

  /* ================================================================ Toasts */
  const stack = $('#messagestack');
  function toast(text, type = 'notice', ms = 2800) {
    const t = document.createElement('div');
    t.className = `toast lg lg--float ${type}`;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const ic = { notice: icon('info'), confirmation: icon('check'), error: icon('info'), loading: '<span class="spinner"></span>' }[type];
    t.innerHTML = `${ic}<span>${esc(text)}</span>`;
    stack.appendChild(t);
    const kill = () => { t.classList.add('is-leaving'); setTimeout(() => t.remove(), reduced() ? 0 : 220); };
    if (ms) setTimeout(kill, ms);
    return { close: kill, el: t };
  }

  /* ================================================================ Menus */
  let openMenuEl = null, menuReturnFocus = null;
  function closeMenu(restore = true) {
    if (!openMenuEl) return;
    const m = openMenuEl; openMenuEl = null;
    m.classList.remove('is-open');
    setTimeout(() => m.remove(), reduced() ? 0 : 160);
    if (restore && menuReturnFocus) menuReturnFocus.focus({ preventScroll: true });
    $$('[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }
  function openMenu(items, at, opts = {}) {
    closeMenu(false);
    menuReturnFocus = document.activeElement;
    const m = document.createElement('div');
    m.className = 'popupmenu lg lg--thick lg--float';
    m.dataset.sheen = '';
    m.setAttribute('role', 'menu');
    if (opts.label) m.setAttribute('aria-label', opts.label);
    m.innerHTML = (opts.title ? `<div class="menu-title">${esc(opts.title)}</div>` : '') + '<ul>' + items.map((it, i) => it.sep ? '<li class="sep" role="separator"></li>' :
      `<li role="none"><button class="menu-item${it.danger ? ' danger' : ''}" role="${it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}"${it.checked !== undefined ? ` aria-checked="${it.checked}"` : ''} data-i="${i}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span>${it.kbd ? `<span class="kbd">${esc(it.kbd)}</span>` : ''}</button></li>`).join('') + '</ul>';
    document.body.appendChild(m);
    const r = m.getBoundingClientRect();
    let x, y, ox = 'left', oy = 'top';
    if (at instanceof Element) {
      const a = at.getBoundingClientRect();
      x = opts.alignRight ? a.right - r.width : a.left; y = a.bottom + 6;
      if (opts.alignRight) ox = 'right';
      if (opts.side) { x = a.right + 8; y = a.top; }
      at.setAttribute('aria-expanded', 'true');
    } else { x = at.x; y = at.y; }
    if (x + r.width > innerWidth - 8) { x = innerWidth - r.width - 8; ox = 'right'; }
    if (y + r.height > innerHeight - 8) { y = Math.max(8, y - r.height - (at instanceof Element ? at.getBoundingClientRect().height + 12 : 0)); oy = 'bottom'; }
    m.style.left = Math.max(8, x) + 'px'; m.style.top = y + 'px';
    m.style.setProperty('--origin', `${oy} ${ox}`);
    requestAnimationFrame(() => m.classList.add('is-open'));
    openMenuEl = m;
    m.addEventListener('click', e => {
      const b = e.target.closest('.menu-item'); if (!b) return;
      const it = items[+b.dataset.i]; closeMenu(!it.keepFocus && !it.noRestore);
      it.run && it.run();
    });
    m.addEventListener('keydown', e => {
      const list = $$('.menu-item', m); const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(); }
    });
    if (opts.keyboard) $('.menu-item', m).focus();
    return m;
  }
  document.addEventListener('pointerdown', e => { if (openMenuEl && !openMenuEl.contains(e.target) && !e.target.closest('[aria-expanded="true"]')) closeMenu(false); }, true);
  addEventListener('resize', () => closeMenu(false));

  /* ================================================================ Dialog */
  function dialog({ title, message, buttons }) {
    return new Promise(resolve => {
      const ret = document.activeElement;
      const layer = document.createElement('div');
      layer.className = 'dialog-layer';
      layer.innerHTML = `<div class="dialog-scrim"></div>
        <div class="dialog lg lg--thick lg--float" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-m" data-sheen>
          <h2 id="dlg-t">${esc(title)}</h2>${message ? `<p id="dlg-m">${esc(message)}</p>` : ''}
          <div class="buttons${buttons.length > 2 ? ' stack' : ''}">${buttons.map((b, i) => `<button class="btn ${b.kind === 'danger' ? 'btn-danger' : b.kind === 'primary' ? 'btn-primary' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
        </div>`;
      document.body.appendChild(layer);
      requestAnimationFrame(() => layer.classList.add('is-open'));
      const cancelIdx = buttons.findIndex(b => b.cancel);
      const done = v => {
        layer.classList.add('is-closing'); layer.classList.remove('is-open');
        setTimeout(() => layer.remove(), reduced() ? 0 : 260);
        ret && ret.focus && ret.focus({ preventScroll: true });
        resolve(v);
      };
      layer.addEventListener('click', e => {
        const b = e.target.closest('button[data-i]'); if (b) return done(buttons[+b.dataset.i].value);
        if (e.target.classList.contains('dialog-scrim') && cancelIdx > -1) done(buttons[cancelIdx].value);
      });
      layer.addEventListener('keydown', e => {
        if (e.key === 'Escape' && cancelIdx > -1) { e.preventDefault(); done(buttons[cancelIdx].value); }
        if (e.key === 'Tab') {   // keep focus inside
          const f = $$('button', layer); const i = f.indexOf(document.activeElement);
          e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        }
      });
      $$('button', layer)[cancelIdx > -1 ? cancelIdx : 0].focus();
    });
  }

  /* ================================================================ Folders */
  const folderUl = $('#mailboxlist');
  function renderFolders() {
    const li = f => {
      const n = unreadIn(f.id);
      const sel = f.id === state.folder ? ' selected' : '';
      const kids = f.children ? `<ul role="group">${f.children.map(li).join('')}</ul>` : '';
      return `<li class="mailbox ${f.id.toLowerCase().replace(/\W+/g, '-')}${sel}" role="treeitem" aria-selected="${!!sel}"${f.children ? ' aria-expanded="true"' : ''}>
        <a href="#${esc(f.id)}" data-folder="${esc(f.id)}"${sel ? ' aria-current="true"' : ''}>${f.children ? `<span class="treetoggle" data-toggle>${icon('chevron', 'i i-sm')}</span>` : ''}${icon(f.icon)}<span class="name">${esc(f.name)}</span>${n ? `<span class="unreadcount" aria-label="${n} 封未读">${n}</span>` : ''}</a>${kids}</li>`;
    };
    folderUl.innerHTML = D.folders.map(li).join('');
  }
  folderUl.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle]');
    if (t) {
      e.preventDefault();
      const item = t.closest('li'); const ul = $('ul', item);
      const open = item.getAttribute('aria-expanded') === 'true';
      item.setAttribute('aria-expanded', String(!open)); ul.hidden = open; t.classList.toggle('collapsed', open);
      return;
    }
    const a = e.target.closest('a[data-folder]'); if (!a) return;
    e.preventDefault();
    openFolder(a.dataset.folder);
    if (compact()) $('#layout-sidebar').classList.remove('is-open');
  });

  async function openFolder(id) {
    if (id === state.folder && !state.query) return;
    state.folder = id; state.selected = null; state.multi.clear();
    renderFolders();
    $('#folder-title').textContent = folderName(id);
    document.title = `Furina Mail · ${folderName(id)}`;
    showSkeleton();
    renderReading(null);
    await wait(420);
    renderList(true);
  }

  /* ================================================================ List */
  const tbody = $('#messagelist tbody');
  const table = $('#messagelist');
  const scroller = $('#messagelist-content');
  const chrome = $('.list-chrome');
  const track = document.createElement('div'); track.className = 'list-track';
  const hl = document.createElement('div'); hl.className = 'row-highlight';
  table.before(track); track.append(hl, table);

  function rowHTML(m) {
    const cls = ['message', m.unread && 'unread', m.flagged && 'flagged', state.selected === m.id && 'selected'].filter(Boolean).join(' ');
    return `<tr id="rcmrow${m.id}" class="${cls}" data-id="${m.id}" tabindex="-1" role="row" aria-selected="${state.selected === m.id}">
      <td class="selection" role="gridcell"><input type="checkbox" tabindex="-1" aria-label="选择邮件"${state.multi.has(m.id) ? ' checked' : ''}></td>
      <td class="subject" role="gridcell">
        <span class="fromto"><span class="adr">${esc(m.from)}</span></span>
        <span class="date">${esc(m.date)}</span>
        <span class="subject-text">${esc(m.subject)}</span>
      </td>
      <td class="flags" role="gridcell">${m.attach ? `<span class="attachment" title="附件">${icon('clip')}</span>` : ''}${m.flagged ? `<span class="flagged" title="已标记">${icon('flagfill')}</span>` : ''}</td>
    </tr>`;
  }
  function visible() {
    const q = state.query.trim().toLowerCase();
    return msgs().filter(m => {
      if (state.onlyUnread && !m.unread) return false;
      if (!q) return true;
      const hay = state.scope === 'from' ? m.from + m.email : state.scope === 'text' ? m.subject + m.from + (m.html ? '' : m.body) : m.subject;
      return hay.toLowerCase().includes(q);
    });
  }
  function updateMeta() {
    const n = unreadIn(state.folder), total = msgs().length;
    const meta = $('#folder-meta');
    if (state.selectMode) meta.textContent = `已选择 ${state.multi.size} 封`;
    else if (state.query) meta.textContent = `找到 ${visible().length} 封`;
    else meta.textContent = n ? `${n} 封未读` : `${total} 封邮件`;
  }
  function renderList(animate) {
    const list = visible();
    tbody.innerHTML = list.map(rowHTML).join('');
    $('.listing-empty').hidden = list.length > 0;
    $('.listing-empty p').textContent = state.query ? '没有找到匹配的邮件。' : '这里很安静。';
    table.classList.toggle('withselection', state.selectMode);
    if (animate && !reduced()) $$('tr', tbody).slice(0, 14).forEach((tr, i) => { tr.classList.add('is-entering'); tr.style.animationDelay = (i * 18) + 'ms'; });
    updateMeta();
    placeHighlight(true);
  }
  function showSkeleton() {
    hl.classList.remove('is-on');
    tbody.innerHTML = Array.from({ length: 8 }, () => '<tr class="skel-row" aria-hidden="true"><td><div class="skel a"></div></td><td><div class="skel b"></div></td></tr>').join('');
    $('.listing-empty').hidden = true;
    $('#folder-meta').textContent = '正在载入…';
  }
  function placeHighlight(instant) {
    const tr = state.selected != null && !state.selectMode && state.multi.size < 2 ? $(`#rcmrow${state.selected}`) : null;
    if (!tr) { hl.classList.remove('is-on'); return; }
    hl.classList.toggle('no-anim', !!instant || !hl.classList.contains('is-on'));
    hl.style.setProperty('--hl-y', tr.offsetTop + 'px');
    hl.style.setProperty('--hl-h', tr.offsetHeight + 'px');
    hl.classList.add('is-on');
    requestAnimationFrame(() => hl.classList.remove('no-anim'));
  }

  function select(id, { focus = true, open = true } = {}) {
    state.selected = id;
    $$('tr.selected', tbody).forEach(tr => { tr.classList.remove('selected'); tr.setAttribute('aria-selected', 'false'); });
    const tr = $(`#rcmrow${id}`);
    if (!tr) return;
    tr.classList.add('selected'); tr.setAttribute('aria-selected', 'true');
    if (focus) tr.focus({ preventScroll: true });
    const top = tr.offsetTop - scroller.scrollTop, bottom = top + tr.offsetHeight;
    const ch = chrome.offsetHeight;
    if (top < ch) scroller.scrollBy({ top: top - ch - 4, behavior: reduced() ? 'auto' : 'smooth' });
    else if (bottom > scroller.clientHeight) scroller.scrollBy({ top: bottom - scroller.clientHeight + 8, behavior: reduced() ? 'auto' : 'smooth' });
    placeHighlight(false);
    if (open) {
      const m = findMsg(id);
      if (m.unread) { m.unread = false; tr.classList.remove('unread'); renderFolders(); updateMeta(); }
      renderReading(m);
      if (narrow()) $('#layout-content').classList.add('is-active');
    }
  }

  tbody.addEventListener('click', e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const id = +tr.dataset.id;
    if (state.selectMode || e.metaKey || e.ctrlKey) {
      if (!state.selectMode) { state.multi.add(state.selected); table.classList.add('multi'); }
      state.multi.has(id) ? state.multi.delete(id) : state.multi.add(id);
      tr.classList.toggle('selected', state.multi.has(id));
      const cb = $('input', tr); if (cb) cb.checked = state.multi.has(id);
      placeHighlight(); updateMeta();
      return;
    }
    table.classList.remove('multi'); state.multi.clear();
    select(id);
  });
  tbody.addEventListener('contextmenu', e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    e.preventDefault();
    const id = +tr.dataset.id;
    if (state.selected !== id) select(id);
    const m = findMsg(id);
    openMenu([
      { label: '回复', icon: 'reply', run: () => compose({ reply: m }) },
      { label: '回复全部', icon: 'replyall', run: () => compose({ reply: m, all: true }) },
      { label: '转发', icon: 'forward', run: () => compose({ forward: m }) },
      { sep: true },
      { label: m.unread ? '标为已读' : '标为未读', icon: 'unread', run: () => toggleUnread(m) },
      { label: m.flagged ? '取消标记' : '标记', icon: 'flag', run: () => toggleFlag(m) },
      { label: '移动到…', icon: 'folder', run: () => moveMenu(m, { x: e.clientX, y: e.clientY }) },
      { sep: true },
      { label: '删除', icon: 'trash', danger: true, kbd: 'Del', run: () => removeMsg(m, 'Trash') },
    ], { x: e.clientX, y: e.clientY }, { label: '邮件操作' });
  });
  table.addEventListener('keydown', e => {
    const list = visible(); const i = list.findIndex(m => m.id === state.selected);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = list[Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (n) select(n.id);
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && i > -1) { e.preventDefault(); removeMsg(list[i], 'Trash'); }
    if (e.key === 'Enter' && i > -1 && narrow()) $('#layout-content').classList.add('is-active');
  });
  scroller.addEventListener('scroll', () => chrome.classList.toggle('is-scrolled', scroller.scrollTop > 2), { passive: true });
  new ResizeObserver(() => { $('#layout-list').style.setProperty('--chrome-h', chrome.offsetHeight + 'px'); placeHighlight(true); }).observe(chrome);
  addEventListener('resize', () => placeHighlight(true));

  /* Row removal: slide + fade, then collapse the gap */
  async function removeMsg(m, to) {
    const tr = $(`#rcmrow${m.id}`);
    const list = visible(); const i = list.findIndex(x => x.id === m.id);
    const next = list[i + 1] || list[i - 1];
    if (tr) {
      if (state.selected === m.id) hl.classList.remove('is-on');
      tr.classList.add('is-leaving');
      await wait(160);
      tr.style.height = tr.offsetHeight + 'px'; tr.classList.add('is-collapsing');
      void tr.offsetHeight; tr.style.height = '0px'; tr.style.paddingTop = tr.style.paddingBottom = '0px';
      await wait(200);
    }
    const arr = msgs(); arr.splice(arr.indexOf(m), 1);
    if (to && to !== state.folder) (D.messages[to] = D.messages[to] || []).unshift(m);
    if (state.selected === m.id) state.selected = null;
    renderList(false); renderFolders();
    if (next && !narrow()) select(next.id, { focus: true }); else { renderReading(null); $('#layout-content').classList.remove('is-active'); }
    toast(to === 'Trash' ? '已移至已删除邮件' : `已移至${folderName(to)}`, 'confirmation');
  }
  function toggleFlag(m) {
    m.flagged = !m.flagged;
    const tr = $(`#rcmrow${m.id}`);
    if (tr) { tr.classList.toggle('flagged', m.flagged); $('td.flags', tr).outerHTML = rowHTML(m).match(/<td class="flags"[\s\S]*?<\/td>/)[0]; }
    syncToolbar(m);
  }
  function toggleUnread(m) {
    m.unread = !m.unread;
    const tr = $(`#rcmrow${m.id}`); if (tr) tr.classList.toggle('unread', m.unread);
    renderFolders(); updateMeta();
  }
  function moveMenu(m, at) {
    const flat = []; (function walk(a) { a.forEach(f => { if (f.id !== state.folder) flat.push(f); if (f.children) walk(f.children); }); })(D.folders);
    openMenu(flat.map(f => ({ label: f.name, icon: f.icon, run: () => removeMsg(m, f.id) })), at, { title: '移动到', label: '移动到' });
  }

  /* ================================================================ Reading pane */
  const view = $('#message-view');
  function renderReading(m) {
    const bar = $('#layout-content > .header');
    if (!m) {
      bar.hidden = true;
      const n = unreadIn(state.folder);
      view.innerHTML = `<div class="reading-empty"><img src="img/logo.png" alt="" onerror="this.onerror=null;this.src='img/placeholder/logo.svg'"><strong>未选择邮件</strong><span>${n ? `${esc(folderName(state.folder))}中有 ${n} 封未读邮件` : '选择一封邮件即可在此阅读'}</span></div>`;
      return;
    }
    bar.hidden = false;
    const body = m.html
      ? `<div class="message-htmlpart">${m.body}</div>`
      : `<div class="message-part">${esc(m.body).replace(/((?:^|\n)&gt; .*)+/g, q => `<blockquote>${q.replace(/(^|\n)&gt; /g, '$1').trim()}</blockquote>`)}</div>`;
    view.innerHTML = `<article class="message-wrap${reduced() ? '' : ' is-entering'}" id="message-header">
      <h2 class="subject">${esc(m.subject)}</h2>
      <div class="header-headers">
        ${photo(m.from)}
        <div class="header-from"><span class="name">${esc(m.from)}</span><span class="addr">&lt;${esc(m.email)}&gt;</span><span class="to">收件人：${esc(D.me.name)}</span></div>
        <div class="header-date">${esc(m.full)}</div>
      </div>
      ${m.attach ? `<ul class="attachmentslist">${m.attach.map(a => `<li><a href="#" onclick="return false"><span class="file-icon">${icon('drafts', 'i i-sm')}</span><span>${esc(a.name)}<span class="attachment-size">${esc(a.size)}</span></span></a></li>`).join('')}</ul>` : ''}
      <div class="message-body">${body}</div>
    </article>`;
    view.scrollTop = 0;
    syncToolbar(m);
  }
  function syncToolbar(m) {
    const b = $('[data-cmd="flag"]'); if (!b) return;
    b.setAttribute('aria-pressed', String(!!m.flagged));
    $('use', b).setAttribute('href', m.flagged ? '#i-flagfill' : '#i-flag');
    b.setAttribute('aria-label', m.flagged ? '取消标记' : '标记'); b.title = b.getAttribute('aria-label');
  }

  /* ================================================================ Compose */
  const layer = $('#compose-layer');
  const toIn = $('#_to'), subj = $('#_subject'), bodyIn = $('#composebody'), chips = $('.recipients');
  let composeReturn = null;
  function addRecipient(v) {
    v = v.trim().replace(/[,;，；]$/, ''); if (!v) return;
    const c = D.contacts.find(x => x.email === v || x.name === v);
    const li = document.createElement('li'); li.className = 'recipient'; li.dataset.addr = c ? c.email : v;
    li.innerHTML = `<span>${esc(c ? c.name : v)}</span><button type="button" aria-label="移除 ${esc(c ? c.name : v)}">${icon('close', 'i i-sm')}</button>`;
    chips.appendChild(li); toIn.value = '';
  }
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.closest('li').remove(); toIn.focus(); } });
  toIn.addEventListener('keydown', e => {
    if (['Enter', ',', ';', '，'].includes(e.key) && toIn.value.trim()) { e.preventDefault(); addRecipient(toIn.value); }
    if (e.key === 'Backspace' && !toIn.value && chips.lastElementChild) chips.lastElementChild.remove();
  });
  toIn.addEventListener('blur', () => addRecipient(toIn.value));
  function compose(opts = {}) {
    closeMenu(false);
    composeReturn = document.activeElement;
    chips.innerHTML = ''; toIn.value = ''; subj.value = ''; bodyIn.value = '';
    $('#cc-row').hidden = true;
    const m = opts.reply || opts.forward;
    $('#compose-title').textContent = opts.reply ? '回复' : opts.forward ? '转发' : '新邮件';
    if (opts.reply) { addRecipient(m.email); subj.value = 'Re: ' + m.subject.replace(/^Re:\s*/, ''); }
    if (opts.forward) subj.value = 'Fwd: ' + m.subject;
    if (m && !m.html) bodyIn.value = `\n\n${m.full}，${m.from} 写道：\n` + m.body.split('\n').map(l => '> ' + l).join('\n');
    layer.hidden = false; layer.classList.remove('is-closing');
    void layer.offsetWidth; layer.classList.add('is-open');
    setTimeout(() => (opts.reply ? bodyIn : toIn).focus({ preventScroll: true }), reduced() ? 0 : 60);
    if (opts.reply) bodyIn.setSelectionRange(0, 0);
    $('#floating-action-button').hidden = true;
    if (narrow()) $('#layout-menu').classList.remove('is-open');
  }
  function shutCompose() {
    layer.classList.add('is-closing'); layer.classList.remove('is-open');
    setTimeout(() => { layer.hidden = true; layer.classList.remove('is-closing'); }, reduced() ? 0 : 260);
    $('#floating-action-button').hidden = false;
    composeReturn && composeReturn.focus && composeReturn.focus({ preventScroll: true });
  }
  async function closeCompose() {
    const dirty = bodyIn.value.trim() && !/^\s*\n\n/.test(bodyIn.value) || (subj.value && !/^(Re|Fwd): /.test(subj.value));
    if (dirty) {
      const v = await dialog({ title: '要存储这封邮件的草稿吗？', message: '如果不存储，你所做的更改将会丢失。', buttons: [
        { label: '存储草稿', kind: 'primary', value: 'save' }, { label: '放弃更改', kind: 'danger', value: 'discard' }, { label: '继续编辑', value: 'cancel', cancel: true }] });
      if (v === 'cancel') return bodyIn.focus();
      if (v === 'save') { D.messages.Drafts.unshift({ id: Date.now(), from: chips.textContent || '(无收件人)', email: '', date: '刚刚', full: '刚刚', subject: subj.value || '(无主题)', body: bodyIn.value }); toast('已存入草稿箱', 'confirmation'); renderFolders(); }
    }
    shutCompose();
  }
  async function send() {
    addRecipient(toIn.value);
    if (!chips.children.length) {
      toast('请至少添加一位收件人。', 'error');
      const row = toIn.closest('.compose-row'); row.animate && !reduced() && row.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 320, easing: 'ease-out' });
      return toIn.focus();
    }
    shutCompose();
    const t = toast('正在发送…', 'loading', 0);
    await wait(900); t.close();
    D.messages.Sent.unshift({ id: Date.now(), from: chips.textContent, email: '', date: '刚刚', full: '刚刚', subject: subj.value || '(无主题)', body: bodyIn.value });
    toast('邮件已发送', 'confirmation');
  }
  layer.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeCompose(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
    if (e.key === 'Tab') {   // keep keyboard focus inside the modal sheet
      const f = $$('button:not([hidden]), input:not([type=hidden]), textarea', $('.compose-sheet')).filter(x => x.offsetParent);
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ================================================================ Search */
  const search = $('#mailsearchform');
  search.addEventListener('focus', () => chrome.classList.add('is-searching'));
  search.addEventListener('blur', () => setTimeout(() => { if (!state.query && !chrome.contains(document.activeElement)) chrome.classList.remove('is-searching'); }, 120));
  search.addEventListener('input', () => {
    state.query = search.value; $('[data-cmd="search-reset"]').hidden = !state.query; $('[data-cmd="search-options"]').hidden = !!state.query;
    $('.searchbar').classList.toggle('is-active', !!state.query);
    renderList(false);
  });
  search.addEventListener('keydown', e => { if (e.key === 'Escape') { resetSearch(); search.blur(); } if (e.key === 'ArrowDown') { const f = visible()[0]; if (f) { e.preventDefault(); select(f.id); } } });
  function resetSearch() { search.value = ''; search.dispatchEvent(new Event('input')); chrome.classList.remove('is-searching'); }
  $('.segmented').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('.segmented button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    state.scope = b.dataset.scope; renderList(false); search.focus();
  });

  /* ================================================================ Tasks & nav indicator */
  const ind = $('.nav-indicator');
  function moveIndicator(instant) {
    const a = $(`#taskmenu .tasks a[data-task="${state.task}"]`);
    if (instant) { ind.style.transition = 'none'; requestAnimationFrame(() => ind.style.transition = ''); }
    ind.style.setProperty('--ind-y', (a.offsetTop) + 'px');
  }
  function switchTask(task) {
    if (task === state.task) return;
    state.task = task;
    $$('#taskmenu .tasks a').forEach(a => { const on = a.dataset.task === task; a.classList.toggle('selected', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    moveIndicator();
    $$('.task-pane').forEach(p => p.hidden = p.dataset.for !== task);
    document.body.className = document.body.className.replace(/task-\w+/, 'task-' + task);
    if (task === 'contacts') renderContacts();
    if (task === 'settings') renderSettings();
    const t = { mail: folderName(state.folder), contacts: '联系人', settings: '设置' }[task];
    document.title = `Furina Mail · ${t}`;
    if (narrow()) $('#layout-menu').classList.remove('is-open');
  }

  function columns(pane, side, listTitle, listMeta, listBody, content, toolbar) {
    pane.innerHTML = `
      <div class="listbox col-sidebar" role="navigation"><div class="header"><span class="header-title">${side.title}</span></div><div class="scroller">${side.body}</div></div>
      <div class="listbox col-list"><div class="list-chrome lg lg--bar"><div class="header">
        <button class="icon-btn back-sidebar-button" data-cmd="folders" aria-label="分组">${icon('sidebar')}</button>
        <button class="icon-btn task-menu-button" data-cmd="menu" aria-label="菜单">${icon('menu')}</button>
        <div class="header-title"><h2>${listTitle}</h2><span>${listMeta}</span></div></div><div class="chrome-pad"></div></div>
        <div class="scroller" style="position:absolute;inset:0;padding:70px 0 16px">${listBody}</div></div>
      <div class="col-content">${toolbar ? `<div class="header lg" role="toolbar" data-sheen>${toolbar}</div>` : ''}<div class="content-scroll scroller">${content}</div></div>`;
  }
  function contactCard(c) {
    return `<div class="contact-card message-wrap${reduced() ? '' : ' is-entering'}">${photo(c.name)}<h2>${esc(c.name)}</h2><p class="org">${esc(c.org || '　')}</p>
      <div class="contact-actions"><button class="btn btn-primary" data-cmd="compose-to" data-addr="${esc(c.email)}">${icon('compose', 'i i-sm')}写邮件</button><button class="btn">${icon('pen', 'i i-sm')}编辑</button></div>
      <div class="grouped"><div class="g-row"><span class="g-label">邮箱</span><span class="g-value"><a href="#" data-cmd="compose-to" data-addr="${esc(c.email)}">${esc(c.email)}</a></span></div>
      ${c.phone ? `<div class="g-row"><span class="g-label">电话</span><span class="g-value">${esc(c.phone)}</span></div>` : ''}
      ${c.org ? `<div class="g-row"><span class="g-label">组织</span><span class="g-value">${esc(c.org)}</span></div>` : ''}</div></div>`;
  }
  function renderContacts() {
    const pane = $('.task-pane[data-for="contacts"]'); if (pane.dataset.ready) return; pane.dataset.ready = 1;
    const cs = [...D.contacts].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    columns(pane,
      { title: '通讯录', body: `<a class="side-item selected" href="#">${icon('contacts')}<span class="name">个人通讯录</span></a><p class="side-label">群组</p><a class="side-item" href="#">${icon('folder')}<span class="name">剧院</span></a><a class="side-item" href="#">${icon('folder')}<span class="name">读书会</span></a>` },
      '联系人', `${cs.length} 位联系人`,
      cs.map((c, i) => `<div class="contact-row${i === 0 ? ' selected' : ''}" tabindex="0" data-c="${i}">${photo(c.name)}<div><div class="n">${esc(c.name)}</div><div class="e">${esc(c.email)}</div></div></div>`).join(''),
      contactCard(cs[0]),
      `<button class="icon-btn" title="新建联系人" aria-label="新建联系人">${icon('plus')}</button><button class="icon-btn" title="写邮件" aria-label="写邮件" data-cmd="compose">${icon('compose')}</button><button class="icon-btn is-danger" title="删除" aria-label="删除">${icon('trash')}</button><button class="icon-btn" title="更多" aria-label="更多">${icon('more')}</button>`);
    pane.addEventListener('click', e => {
      const r = e.target.closest('.contact-row'); if (!r) return;
      $$('.contact-row', pane).forEach(x => x.classList.toggle('selected', x === r));
      $('.content-scroll', pane).innerHTML = contactCard(cs[+r.dataset.c]);
    });
    pane.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('contact-row')) e.target.click(); });
  }
  function renderSettings() {
    const pane = $('.task-pane[data-for="settings"]'); if (pane.dataset.ready) return; pane.dataset.ready = 1;
    const sections = ['用户界面', '邮箱视图', '显示邮件', '撰写邮件', '联系人', '特殊文件夹', '服务器设置'];
    columns(pane,
      { title: '设置', body: [['settings', '偏好设置', 1], ['folder', '文件夹'], ['identity', '身份'], ['pen', '回复模板']].map(([i, n, s]) => `<a class="side-item${s ? ' selected' : ''}" href="#">${icon(i)}<span class="name">${n}</span></a>`).join('') },
      '偏好设置', '7 个分区',
      sections.map((s, i) => `<div class="contact-row${i === 0 ? ' selected' : ''}" tabindex="0"><div class="n">${s}</div></div>`).join(''),
      `<form class="settings-form message-wrap" onsubmit="return false">
        <h2>用户界面</h2><p>语言、时间和界面的基本行为。</p>
        <h3>常规</h3>
        <div class="grouped">
          <div class="g-row"><label class="g-label" for="s-lang">语言</label><span class="g-value"><select id="s-lang" class="field"><option>简体中文</option><option>English (US)</option></select></span></div>
          <div class="g-row"><label class="g-label" for="s-tz">时区</label><span class="g-value"><select id="s-tz" class="field"><option>自动</option><option>Asia/Shanghai</option></select></span></div>
          <div class="g-row"><label class="g-label" for="s-time">时间格式</label><span class="g-value"><select id="s-time" class="field"><option>14:30</option><option>2:30 PM</option></select></span></div>
          <div class="g-row"><label class="g-label" for="s-pretty">美化日期</label><span class="g-value" style="display:flex;justify-content:flex-end"><span class="switch"><input id="s-pretty" type="checkbox" checked><span></span></span></span></div>
        </div>
        <h3>主界面</h3>
        <div class="grouped">
          <div class="g-row"><label class="g-label" for="s-refresh">刷新</label><span class="g-value"><select id="s-refresh" class="field"><option>每 5 分钟</option><option>每 1 分钟</option><option>从不</option></select></span></div>
          <div class="g-row"><label class="g-label" for="s-next">删除后显示下一封</label><span class="g-value" style="display:flex;justify-content:flex-end"><span class="switch"><input id="s-next" type="checkbox" checked><span></span></span></span></div>
        </div>
        <div class="formbuttons"><button class="btn btn-primary" data-cmd="save-settings">保存</button></div>
      </form>`, null);
    pane.addEventListener('click', e => { const r = e.target.closest('.contact-row'); if (r) $$('.contact-row', pane).forEach(x => x.classList.toggle('selected', x === r)); });
  }

  /* ================================================================ Theme (Elastic cookie: colorMode) */
  function setTheme(mode) {
    const apply = () => {
      root.classList.toggle('dark-mode', mode === 'dark');
      const a = $('#taskmenu .theme');
      $('use', a).setAttribute('href', mode === 'dark' ? '#i-sun' : '#i-moon');
      const label = mode === 'dark' ? '浅色模式' : '深色模式';
      $('.inner', a).textContent = label; a.title = label;
    };
    try { document.cookie = `colorMode=${mode}; path=/; max-age=31536000; SameSite=Lax`; } catch (e) { /* sandboxed preview */ }
    if (document.startViewTransition && !reduced()) document.startViewTransition(apply);
    else { root.classList.add('fm-theme-fading'); apply(); setTimeout(() => root.classList.remove('fm-theme-fading'), 360); }
    document.dispatchEvent(new Event('fm:theme'));
  }
  window.FMTheme = { set: setTheme };

  /* ================================================================ Commands */
  const cmds = {
    compose: () => compose(),
    'compose-close': () => closeCompose(),
    send: () => send(),
    'save-draft': () => { toast('已存入草稿箱', 'confirmation'); },
    cc: () => { $('#cc-row').hidden = false; $('#_cc').focus(); },
    theme: () => setTheme(root.classList.contains('dark-mode') ? 'light' : 'dark'),
    reply: () => state.selected && compose({ reply: findMsg(state.selected) }),
    'reply-all': () => state.selected && compose({ reply: findMsg(state.selected), all: true }),
    forward: () => state.selected && compose({ forward: findMsg(state.selected) }),
    archive: () => state.selected && removeMsg(findMsg(state.selected), 'Archive'),
    delete: () => state.selected && removeMsg(findMsg(state.selected), 'Trash'),
    flag: () => state.selected && toggleFlag(findMsg(state.selected)),
    back: () => $('#layout-content').classList.remove('is-active'),
    refresh: (b) => {
      if (!reduced()) b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 620, easing: 'cubic-bezier(.2,0,0,1)' });
      $('#folder-meta').textContent = '已是最新';
      setTimeout(updateMeta, 1600);
    },
    select: (b) => {
      state.selectMode = !state.selectMode; b.setAttribute('aria-pressed', String(state.selectMode));
      state.multi.clear(); if (state.selectMode && state.selected) state.multi.add(state.selected);
      table.classList.toggle('multi', state.selectMode); renderList(false);
    },
    'search-reset': () => { resetSearch(); search.focus(); },
    'search-options': (b) => openMenu(['主题', '发件人', '收件人', '正文'].map((l, i) => ({ label: l, checked: i === 0 })), b, { title: '搜索范围', alignRight: true }),
    'list-options': (b) => openMenu([
      { label: '按日期排序', checked: true }, { label: '按发件人排序', checked: false }, { label: '按主题排序', checked: false }, { sep: true },
      { label: '按主题分组', checked: false },
      { label: '仅显示未读邮件', checked: state.onlyUnread, run: () => { state.onlyUnread = !state.onlyUnread; renderList(false); } },
    ], b, { title: '列表选项', alignRight: true }),
    more: (b) => { const m = findMsg(state.selected); if (!m) return; openMenu([
      { label: m.unread ? '标为已读' : '标为未读', icon: 'unread', run: () => toggleUnread(m) },
      { label: '移动到…', icon: 'folder', run: () => moveMenu(m, b) },
      { sep: true }, { label: '打印', icon: 'print', kbd: '⌘P' }, { label: '下载 (.eml)', icon: 'download' }, { label: '显示源码', icon: 'drafts' },
    ], b, { alignRight: true, label: '更多操作' }); },
    'folder-actions': (b) => openMenu([
      { label: '全部标为已读', icon: 'check', run: () => { msgs().forEach(m => m.unread = false); renderList(false); renderFolders(); } },
      { label: '管理文件夹', icon: 'settings', run: () => switchTask('settings') },
      { sep: true },
      { label: '清空已删除邮件…', icon: 'trash', danger: true, run: async () => {
        const v = await dialog({ title: '清空“已删除邮件”？', message: '其中的邮件将被永久删除，此操作无法撤销。', buttons: [{ label: '取消', value: false, cancel: true }, { label: '删除', kind: 'danger', value: true }] });
        if (v) { D.messages.Trash = []; if (state.folder === 'Trash') renderList(false); renderFolders(); toast('已清空“已删除邮件”', 'confirmation'); }
      } },
    ], b, { alignRight: true, label: '文件夹操作' }),
    account: (b) => openMenu([
      { label: `${D.me.name} · ${D.me.email}`, icon: 'identity' },
      { sep: true },
      { label: '减弱动态效果', checked: root.dataset.motion === 'reduced', run: () => { root.dataset.motion === 'reduced' ? delete root.dataset.motion : root.dataset.motion = 'reduced'; } },
      { label: '关于 Furina Mail', icon: 'info', run: () => dialog({ title: 'Furina Mail', message: '基于 Roundcube Webmail 1.7 · Elastic 子主题', buttons: [{ label: '好', kind: 'primary', value: 1, cancel: true }] }) },
      { sep: true },
      { label: '注销', icon: 'logout', run: () => { location.href = 'login.html'; } },
    ], b, { side: true, label: '账户' }),
    folders: () => $('#layout-sidebar').classList.toggle('is-open'),
    menu: () => $('#layout-menu').classList.toggle('is-open'),
    'save-settings': () => toast('设置已保存', 'confirmation'),
    'compose-to': (b) => { compose(); addRecipient(b.dataset.addr); $('#_subject').focus(); },
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-cmd]');
    if (t) {
      e.preventDefault();
      const c = cmds[t.dataset.cmd];
      if (c) { const kb = e.detail === 0; c(t, kb); if (kb && openMenuEl) $('.menu-item', openMenuEl).focus(); }
      return;
    }
    const task = e.target.closest('#taskmenu .tasks a');
    if (task) { e.preventDefault(); switchTask(task.dataset.task); }
    if (compact() && !e.target.closest('.col-sidebar')) $$('.col-sidebar.is-open').forEach(s => s.classList.remove('is-open'));
    if (narrow() && !e.target.closest('#layout-menu')) $('#layout-menu').classList.remove('is-open');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $$('.col-sidebar.is-open, #layout-menu.is-open').forEach(s => s.classList.remove('is-open')); }
    if (e.target.matches('input, textarea, select') || layer.contains(e.target)) return;
    if (e.key === '/' ) { e.preventDefault(); search.focus(); }
    if (e.key === 'n' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); compose(); }
  });

  /* ================================================================ Boot */
  renderFolders();
  renderList(true);
  renderReading(null);
  requestAnimationFrame(() => {
    moveIndicator(true);
    const first = visible()[0];
    if (first && !narrow()) select(first.id, { focus: false });
  });
  if (root.classList.contains('dark-mode')) { const a = $('#taskmenu .theme'); $('use', a).setAttribute('href', '#i-sun'); $('.inner', a).textContent = '浅色模式'; a.title = '浅色模式'; }
})();
