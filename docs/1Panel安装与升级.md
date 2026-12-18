# 1Panel 安装、升级与回滚

本主题是一个普通的 Roundcube 皮肤文件夹（`skins/furina`），继承 Elastic。
安装过程**不需要**停止、重建或重启容器，不动数据卷、PostgreSQL、Fastmail 的 IMAP/SMTP 配置和任何邮件数据。

> 下文路径以 1Panel 默认安装为例：应用目录通常是 `/opt/1panel/apps/roundcube/<应用名>/`，
> 其中 `data/` 挂载为容器内的 `/var/www/html`。请先在 1Panel →「应用商店 → 已安装 → Roundcube → 目录」里确认实际路径。
> 下面用 `$APP` 代表这个应用目录。

## 0. 先确认版本（只读）

主题按 **Roundcube 1.7.x** 构建（编译样式和三个模板片段取自 1.7.7 的 Elastic）。

```bash
docker ps --format '{{.Names}}  {{.Image}}' | grep -i roundcube
```

```bash
docker exec <容器名> sh -c 'grep -m1 "RCMAIL_VERSION" /var/www/html/program/include/iniset.php'
```

- 1.7.x：直接安装。（2026-12-17 已只读核对：你的生产容器是 `roundcube/roundcubemail:1.7.7-apache`。）
- 1.6.x 或更早：先不要安装，告诉我版本号；需要用对应版本的 Elastic 源码重新运行 `tools/build-skin.sh`，并核对 `templates/includes/` 里的三个片段。

## 1. 安装主题文件（持久化）

1. 在 1Panel「文件」中进入 `$APP/data/skins/`，确认里面有 `elastic/`。
2. 上传 `furina-mail-skin-<版本>.zip`，解压后得到 `$APP/data/skins/furina/`（里面直接是 `meta.json`、`assets/`、`styles/`…）。
3. 权限与相邻的 `elastic/` 保持一致（通常属主 `www-data`，目录 755、文件 644）。也可以在服务器上执行：

```bash
docker exec <容器名> chown -R www-data:www-data /var/www/html/skins/furina
```

因为 `data/` 是挂载卷，主题会在容器更新、重建后保留。

## 2. 启用

三种方式任选其一，推荐 A。

### A. 修改配置文件（推荐：立即生效，所有人包括登录页都使用新主题，不重启）

1. 先查看现有配置（只读）：

```bash
docker exec <容器名> cat /var/www/html/config/config.inc.php
```

   确认里面有一行 `include(__DIR__ . '/config.docker.inc.php');`。
2. 在 1Panel「文件」中复制一份 `$APP/data/config/config.inc.php` 作为备份（例如 `config.inc.php.bak-20261217`）。
3. 在 `include(... config.docker.inc.php ...)` 那一行**之后**追加：

```php
$config['skin'] = 'furina';
```

4. 保存后刷新浏览器即可（PHP 每次请求都会读取配置；如果开了 OPcache，最多等几秒）。

说明：容器每次启动都会根据环境变量重写 `config.docker.inc.php`（其中有 `skin = elastic`），
写在它后面的这一行会覆盖它，而 `config.inc.php` 本身在挂载卷里，不会被重写。

### B. 每个用户自己选（不改任何配置）

登录后进入「设置 → 偏好设置 → 用户界面 → 界面皮肤」，选择 **Furina Mail**。
只对该用户生效；**登录页仍是 Elastic**，因为登录前还不知道是哪个用户。

### C. 1Panel 环境变量（需要重建容器，执行前请自行确认）

在应用参数里设置 `ROUNDCUBEMAIL_SKIN=furina`。1Panel 保存参数时会重建容器。
数据卷会保留，但会有短暂中断，所以不作为默认方式。

## 3. 安装后检查

- 登录页：背景、角色占位图、玻璃面板正常显示；输错密码时错误提示出现在面板内。
- 登录后：收件箱、阅读、撰写并发送一封测试邮件给自己、搜索、移动到存档、删除到“已删除邮件”。
- 深色模式：左下角月亮按钮切换。
- 手机：用手机浏览器打开，确认底部卡片登录、列表和抽屉菜单。

## 4. 自定义

- 图片：见 `docs/图片替换指南.md`。
- 参数：编辑 `skins/furina/config.css`，说明见 `docs/动效与玻璃参数.md`。

## 5. 升级主题

1. 在 `$APP/data/skins/` 中把现有 `furina` **重命名**为 `furina.bak-<日期>`（不删除，方便回退）。
2. 解压新版本得到新的 `furina/`。
3. 把旧版本里你改过的文件复制回新目录：
   - `assets/` 里替换过的图片；
   - `config.css`（如果新版本的 `config.css` 增加了新参数，把你改过的几行合并进去即可）。
4. 刷新浏览器。CSS、JS、PNG 带版本参数，会自动取新文件；背景 `.jpg` 由主题自动重新验证。
5. 确认无误后，`furina.bak-<日期>` 可以保留，也可以以后再自行处理。

### 从 1.0.0 升级到 1.1.0

- 按上面 1–5 步操作即可，**不需要改服务器配置**，不重启容器。
- 旧的 `config.css` 可以原样复制回来：1.1.0 新增的参数（对话框不透明度 `--glass-fill-modal`）在主题里有默认值，旧文件里没有这一行也能正常工作。想调整时，把新版 `config.css` 里的这一行抄过去。
- 1.1.0 在皮肤里设置了产品名 `Furina Mail`（`meta.json` 的 `product_name`），浏览器标题、登录页会显示它。它会覆盖服务器 `config.inc.php` 里的 `product_name`；要改名，改 `skins/furina/meta.json`。
- 安装包文件名：`furina-mail-skin-1.1.0.zip`（只含主题）、`furina-mail-1.1.0-full.zip`（含文档、测试和工具）。用 `SHA256SUMS.txt` 可核对下载是否完整：

```bash
shasum -a 256 -c SHA256SUMS.txt
```

升级 **Roundcube 本身**（例如 1.7.7 → 1.7.8）时：主题不需要动。跨大版本（1.7 → 1.8）前请先回滚到 Elastic，
等主题适配新版本后再启用。

## 6. 回滚到 Elastic

| 启用方式 | 回滚方法 | 生效 |
| --- | --- | --- |
| A 配置文件 | 删除或注释掉 `$config['skin'] = 'furina';` 这一行（或用备份文件覆盖回来） | 刷新即生效，不重启 |
| B 用户自选 | 在「设置 → 偏好设置 → 用户界面 → 界面皮肤」选回 Elastic | 立即 |
| C 环境变量 | 把 `ROUNDCUBEMAIL_SKIN` 改回 `elastic`（会重建容器） | 容器重建后 |

`skins/furina/` 文件夹可以一直保留，不影响 Elastic。即使把它移走，选过 Furina 的用户也会自动回到默认皮肤。
回滚不涉及数据库、邮件、IMAP/SMTP 配置。

## 安全说明

- 主题只包含静态文件（CSS、JS、图片、模板），不包含 PHP 代码，不修改任何配置。
- `furina.js` 只做显示效果：不读取、不保存用户名或密码，不使用 Cookie 或本地存储，不向外部发送任何请求。
- 登录表单完全是 Roundcube 原生的（字段、令牌、提交地址都未改动）。
