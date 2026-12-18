/*
 * Furina Mail — 帧率探针 / frame-rate probe (read-only, stores nothing)
 *
 * 用法 / How to use (Safari, Chrome or Firefox):
 *   1. 打开 Roundcube 邮件列表，打开开发者工具的“控制台”
 *      (Safari: 设置 → 高级 → 勾选“在菜单栏中显示网页开发者功能”，然后 ⌥⌘C)。
 *   2. 粘贴本文件全部内容，回车。
 *   3. 在 8 秒内正常滚动列表、切换几封邮件；结束后控制台打印结果。
 *
 *   Paste into the console on the mail list, then scroll / click for 8 seconds.
 *
 * 读数 / Reading it: fps ≈ 60（ProMotion 屏约 120）且 jank < 5% 为流畅。
 * 可在同一台机器上把皮肤临时切回 Elastic 对比（设置 → 用户界面 → 界面皮肤）。
 */
(function (seconds) {
  var frames = [], last = performance.now(), end = last + seconds * 1000;
  console.log('[Furina perf] 开始记录 ' + seconds + ' 秒：请滚动列表 / recording…');
  function tick(t) {
    frames.push(t - last); last = t;
    if (t < end) requestAnimationFrame(tick); else report();
  }
  function report() {
    var f = frames.slice(1).sort(function (a, b) { return a - b; });
    var q = function (p) { return f.length ? f[Math.min(f.length - 1, Math.floor(p * f.length))].toFixed(1) : '-'; };
    var median = f.length ? f[Math.floor(f.length / 2)] : 16.7;
    var jank = f.filter(function (x) { return x > median * 1.5; }).length;
    var result = {
      skin: (document.querySelector('link[href*="skins/"]') || {}).href ? (document.querySelector('link[href*="skins/"]').href.match(/skins\/([^/]+)/) || [])[1] : '?',
      engine: navigator.userAgent.replace(/^.*(Version\/[\d.]+ Safari|Chrome\/[\d.]+|Firefox\/[\d.]+).*$/, '$1'),
      fps: +(f.length / seconds).toFixed(1),
      p50_ms: q(0.5), p95_ms: q(0.95), worst_ms: q(0.999),
      jank_pct: f.length ? +(100 * jank / f.length).toFixed(1) : 0,
      rows: document.querySelectorAll('#messagelist tbody tr').length,
      dark: document.documentElement.classList.contains('dark-mode'),
    };
    console.table(result);
  }
  requestAnimationFrame(tick);
})(8);
