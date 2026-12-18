# 测试

| 文件 | 内容 | 需要什么 |
| --- | --- | --- |
| `static-checks.mjs` | 皮肤配置、脚本安全、Safari 前缀、图标、语言、对比度（47 项） | 只要 Node.js |
| `e2e.mjs` | 在真实 Roundcube 上测登录、列表、焦点、减弱动态效果、缩放、深浅色、手机抽屉、撰写 | 下面的测试环境 |
| `reading.mjs` | 邮件正文：九类邮件 × 深浅色、引用线、智能适配/原始样式切换、内容不变、撰写隔离；`SHOTS=目录` 输出截图 | 同上（含 Reading 文件夹，由 `mail_fixtures.py` 提供） |
| `screens.mjs` | 15 个界面 × 浅色/深色的真实截图 | 同上 |
| `perf.mjs` | 3000 封邮件文件夹：打开、滚动、连续选择、深浅色切换、切换文件夹 | 同上，加批量数据 |
| `lib.mjs` | 共用的登录、打开邮箱、浏览器启动 | — |

```bash
node tests/static-checks.mjs
```

## 测试环境（全部在本机，不连生产，不连 Fastmail）

1. **Roundcube 1.7.7**：从 roundcube.net 下载 `roundcubemail-1.7.7-complete.tar.gz` 解压，按官方说明安装依赖。
   把本项目的 `skins/furina` 链接（或复制）到它的 `skins/furina`。`config/config.inc.php` 最少需要：

   ```php
   $config['db_dsnw'] = 'sqlite:////绝对路径/roundcube.db?mode=0646';
   $config['imap_host'] = 'localhost:1143';
   $config['smtp_host'] = 'localhost:2525';
   $config['smtp_user'] = '';
   $config['smtp_pass'] = '';
   $config['skin'] = 'furina';
   $config['language'] = 'zh_CN';
   $config['plugins'] = ['archive', 'zipdownload', 'markasjunk'];
   $config['archive_mbox'] = 'Archive';
   $config['message_sort_order'] = 'DESC';
   $config['mail_pagesize'] = 200;   // 性能测试用；平时可不设
   // des_key 用 Roundcube 安装程序生成的随机值，不要提交
   ```

   用 PHP 内置服务器运行：`php -S 127.0.0.1:8090 -t <roundcube>/public_html`。

2. **本地邮件服务器**（Python 3 + Twisted，只监听 127.0.0.1，任意用户名，密码 `test`）：

   ```bash
   python3 -I tools/test-env/fakemail.py
   ```

   性能测试加一个 3000 封邮件的 `Bulk` 文件夹（内容固定，可复现）：

   ```bash
   FAKEMAIL_BULK=3000 python3 -I tools/test-env/fakemail.py
   ```

3. **Playwright**（装在项目外，不进仓库）：

   ```bash
   mkdir -p ~/pw && cd ~/pw && npm install playwright && npx playwright install webkit
   ```

   Linux 上 WebKit 还需要系统库：`sudo npx playwright install-deps webkit`。Chromium 默认用系统的 Chrome，可用 `CHROME_PATH` 指定。

## 运行

```bash
export PLAYWRIGHT_MODULE=~/pw/node_modules/playwright/index.mjs
```

```bash
ENGINES=chromium,webkit node tests/e2e.mjs
```

```bash
OUT=/tmp/furina-shots ENGINES=webkit,chromium node tests/screens.mjs
```

```bash
ENGINES=chromium,webkit node tests/perf.mjs > perf.json
```

| 环境变量 | 默认 | 说明 |
| --- | --- | --- |
| `RC_URL` | `http://127.0.0.1:8090` | 测试用 Roundcube 地址 |
| `RC_USER` / `RC_PASS` | `furina@example.com` / `test` | 本地假邮件服务器的测试账户 |
| `ENGINES` | `chromium,webkit`（截图默认 `webkit`） | 逗号分隔 |
| `ONLY` | — | 正则，只跑名字匹配的测试或截图 |
| `OUT` | `screens` | 截图输出目录 |
| `LABEL` | `furina` | 性能结果里的标签（换成 Elastic 皮肤对照时改成 `elastic`） |

## 注意

- **Linux 上的 WebKit 不等于 Mac 上的 Safari**：Playwright 的 WebKitGTK 构建不绘制 `backdrop-filter`，也没有硬件合成层。它用来验证布局、脚本和样式解析；玻璃观感和流畅度请在 Mac 上看。
- **Safari 实测**：把 `tools/perf-probe.js` 粘贴到 Safari 控制台，滚动 8 秒即可得到帧率。
- 文档里的截图（`docs/截图/`）由 `screens.mjs` 在 Chromium 上生成。Chromium 能绘制真实的背景模糊。
