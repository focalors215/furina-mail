/* Furina Mail — icon sprite (original line icons, 24×24, stroke 1.7, round caps).
   Usage: <svg class="i"><use href="#i-mail"/></svg>. The skin uses the same paths as CSS masks. */
(function () {
  const P = {
    compose:  '<path d="M12 20h8"/><path d="M15.6 4.4a2 2 0 0 1 2.9 2.9L8 17.8l-3.9 1 1-3.9Z"/>',
    mail:     '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 7.1 5a1.6 1.6 0 0 0 1.8 0l7.1-5"/>',
    contacts: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c.9-3.4 3.7-5.2 7-5.2s6.1 1.8 7 5.2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2.6-1.5L14.2 2.6h-4l-.4 2.4a7.5 7.5 0 0 0-2.6 1.5L5 5.6 3 9l2 1.5a7.6 7.6 0 0 0 0 3L3 15l2 3.4 2.3-.9a7.5 7.5 0 0 0 2.6 1.5l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2.6-1.5l2.3.9 2-3.4Z"/>',
    moon:     '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    info:     '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
    alert:    '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
    logout:   '<path d="M14 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
    inbox:    '<path d="M3.5 13.5 6 5.8A2 2 0 0 1 7.9 4.5h8.2A2 2 0 0 1 18 5.8l2.5 7.7V17a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17Z"/><path d="M3.5 13.5H8l1.2 2h5.6l1.2-2h4.5"/>',
    drafts:   '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8Z"/><path d="M14 3.5V8h4.5M9 13h6M9 16.5h4"/>',
    sent:     '<path d="M20.5 3.5 10 14"/><path d="m20.5 3.5-6.6 17-3.9-6.5-6.5-3.9Z"/>',
    junk:     '<path d="M12 3 4.5 6v5.5c0 4.3 3.1 8 7.5 9.5 4.4-1.5 7.5-5.2 7.5-9.5V6Z"/><path d="M12 8.5v4.5M12 15.8v.1"/>',
    trash:    '<path d="M4.5 6.5h15M9.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7"/><path d="m6.5 6.5.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12.1"/><path d="M10.2 10.5v6M13.8 10.5v6"/>',
    archive:  '<rect x="3" y="4" width="18" height="4.5" rx="1.5"/><path d="M4.8 8.5V18a2 2 0 0 0 2 2h10.4a2 2 0 0 0 2-2V8.5M10 12.5h4"/>',
    folder:   '<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.3l2 2.2H18a2.5 2.5 0 0 1 2.5 2.5v7.8A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5Z"/>',
    flag:     '<path d="M5.5 21V4.5"/><path d="M5.5 4.8c4-2.4 7 2.4 13 0v8.4c-6 2.4-9-2.4-13 0"/>',
    flagfill: '<path d="M5.5 21V4.5"/><path d="M5.5 4.8c4-2.4 7 2.4 13 0v8.4c-6 2.4-9-2.4-13 0Z" fill="currentColor"/>',
    clip:     '<path d="m20 11.5-7.6 7.6a5 5 0 0 1-7.1-7.1l8.2-8.2a3.3 3.3 0 0 1 4.7 4.7l-8.1 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',
    search:   '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
    refresh:  '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
    select:   '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-4.8"/>',
    filter:   '<path d="M4.5 7h15M7.5 12h9M10.5 17h3"/>',
    more:     '<circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    reply:    '<path d="M9.5 6.5 4 12l5.5 5.5"/><path d="M4.5 12H14a6 6 0 0 1 6 6v.5"/>',
    replyall: '<path d="M12 6.5 6.5 12l5.5 5.5"/><path d="M7.5 6.5 2 12l5.5 5.5"/><path d="M7 12h8a6 6 0 0 1 6 6v.5"/>',
    forward:  '<path d="M14.5 6.5 20 12l-5.5 5.5"/><path d="M19.5 12H10a6 6 0 0 0-6 6v.5"/>',
    back:     '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    chevron:  '<path d="m7 10 5 5 5-5"/>',
    chevronr: '<path d="m10 7 5 5-5 5"/>',
    close:    '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    eye:      '<path d="M2.8 12S6.2 5.5 12 5.5 21.2 12 21.2 12 17.8 18.5 12 18.5 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff:   '<path d="M4 4l16 16"/><path d="M9.9 6A9.5 9.5 0 0 1 12 5.5c5.8 0 9.2 6.5 9.2 6.5a16 16 0 0 1-2.6 3.4M6.3 7.6A15.7 15.7 0 0 0 2.8 12s3.4 6.5 9.2 6.5a9 9 0 0 0 4.2-1"/><path d="M10 10a3 3 0 0 0 4.1 4.2"/>',
    plus:     '<path d="M12 5v14M5 12h14"/>',
    sidebar:  '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M9.5 4.5v15"/>',
    menu:     '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
    bell:     '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    palette:  '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-.9.7-1.6 1.6-1.6h2.1a4 4 0 0 0 4-4c0-4-3.8-7.1-8.5-7.1Z"/><circle cx="7.8" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.6" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="7.8" r="1" fill="currentColor" stroke="none"/>',
    shield:   '<path d="M12 3 4.5 6v5.5c0 4.3 3.1 8 7.5 9.5 4.4-1.5 7.5-5.2 7.5-9.5V6Z"/><path d="m9 12 2.2 2.2L15.3 10"/>',
    pen:      '<path d="M4 20c3-.2 4.2-2.8 6.5-2.8 2.5 0 2.7 2.3 5 2.3 1.6 0 2.8-1 4-2.3"/><path d="m14.5 4.5 3 3L9 16l-3.8.8L6 13Z"/>',
    identity: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3"/>',
    check:    '<path d="m5.5 12.5 4.2 4.2 8.8-9.2"/>',
    lock:     '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    unread:   '<circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>',
    drop:     '<path d="M12 3.2c3.3 4 6.2 7.4 6.2 10.8A6.2 6.2 0 0 1 5.8 14c0-3.4 2.9-6.8 6.2-10.8Z"/><path d="M8.6 14.6c1.2.9 2.3.9 3.4 0s2.2-.9 3.4 0"/>',
    print:    '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14.5h10v6H7Z"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>',
    upload:   '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M5 19.5h14"/>',
    tag:      '<path d="M3.5 11.6V5a1.5 1.5 0 0 1 1.5-1.5h6.6a1.5 1.5 0 0 1 1 .4l7.6 7.6a1.5 1.5 0 0 1 0 2.1l-6.5 6.5a1.5 1.5 0 0 1-2.1 0l-7.6-7.6a1.5 1.5 0 0 1-.5-1Z"/><circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/>',
    threads:  '<path d="M4.5 6h15M8 12h11.5M11.5 18h8"/><path d="M4.5 6v6.5a2 2 0 0 0 2 2H8M8 12v4.5a1.5 1.5 0 0 0 1.5 1.5h2"/>',
    book:     '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5Z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><circle cx="12" cy="9" r="2.2"/><path d="M8.8 14c.6-1.3 1.8-2 3.2-2s2.6.7 3.2 2"/>',
    users:    '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c.8-3.1 3.2-4.7 6-4.7s5.2 1.6 6 4.7"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.3 14.6c1.8.6 3.1 2 3.7 4.4"/>',
    copy:     '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
    code:     '<path d="m8.5 7.5-4.5 4.5 4.5 4.5M15.5 7.5l4.5 4.5-4.5 4.5M13.2 5.5l-2.4 13"/>',
    external: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13"/><path d="M17.5 14v3.5A2.5 2.5 0 0 1 15 20H6.5A2.5 2.5 0 0 1 4 17.5V9A2.5 2.5 0 0 1 6.5 6.5H10"/>',
    undo:     '<path d="M8.5 5 4.5 9l4 4"/><path d="M4.5 9h10a5 5 0 0 1 0 10h-3"/>',
  };
  let s = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">';
  for (const [k, v] of Object.entries(P)) {
    s += `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`;
  }
  s += '</svg>';
  document.body.insertAdjacentHTML('afterbegin', s);
  window.FM_ICON_PATHS = P;
})();
