# Furina Mail — Roundcube 主题项目

一套 Roundcube 1.7 的 Elastic 子皮肤：遵循 Apple 设计规范，功能层使用液态玻璃，配色为深海蓝与香槟金。当前版本 **1.2.1**，更新内容见 [CHANGELOG.md](CHANGELOG.md)。

| 浅色 | 深色 |
| --- | --- |
| ![阅读-浅色](docs/截图/03-阅读-浅色.jpg) | ![阅读-深色](docs/截图/04-阅读-深色.jpg) |
| ![登录](docs/截图/01-登录.jpg) | ![菜单-深色](docs/截图/06-菜单-深色.jpg) |

截图来自真实运行的 Roundcube 1.7.7（本地测试数据，角色图为占位图），全部截图见 `docs/截图/`。

| 位置 | 内容 |
| --- | --- |
| `skins/furina/` | 可安装的主题（Elastic 子皮肤）源码 |
| `skins/furina/config.css` | 统一配置：构图、玻璃、圆角、动效、强调色 |
| `skins/furina/assets/` | 可替换图片：background.jpg、character.png、logo.png、avatar.png、favicon.png |
| `dist/furina-mail-skin-1.2.1.zip` | 安装包：解压到 Roundcube 的 `skins/` 目录 |
| `dist/furina-mail-1.2.1-full.zip` | 主题 + 文档 + 测试 + 工具 + 预览 |
| `dist/SHA256SUMS.txt` | 两个安装包的校验值 |
| `docs/1Panel安装与升级.md` | 安装、启用、升级（含 1.0.0 → 1.2.1）、回滚到 Elastic |
| `docs/图片替换指南.md` | 五张图片的规格与替换方法 |
| `docs/动效与玻璃参数.md` | 液态玻璃各层参数、动效时长与曲线、可调项 |
| `docs/测试报告.md` | 测试环境与结果、性能对照、无障碍、已知限制 |
| `docs/design-system.md` | 设计系统 |
| `docs/截图/` | 真实运行截图 |
| `tests/` | 静态检查、端到端测试（Chromium + WebKit）、截图、性能测试，见 `tests/README.md` |
| `preview/` | 三个静态交互预览（登录、浅色、深色），`python3 -I tools/serve.py 4917 preview` |
| `tools/package.py` | 可复现打包：`python3 -I tools/package.py --check` |
| `tools/perf-probe.js` | 粘贴到 Safari 控制台，测列表滚动帧率 |
| `tools/build-skin.sh` | 改了 `styles/src/*.less` 或图标后重新构建（服务器上不需要） |
| `tools/build-icons.mjs` | 从 `preview/js/icons.js` 生成 `skins/furina/icons/*.svg` |
| `tools/test-env/` | 本地测试用的假 IMAP/SMTP（仅开发用） |

主题基于 Roundcube 的 Elastic 皮肤（© Roundcube Dev Team），按 CC BY-SA 3.0 发布，见 `skins/furina/README.md`。
