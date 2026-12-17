# Furina Mail — Roundcube 主题项目

| 位置 | 内容 |
| --- | --- |
| `skins/furina/` | 可安装的主题（Elastic 子皮肤）源码 |
| `skins/furina/config.css` | 统一配置：构图、玻璃、圆角、动效、强调色 |
| `skins/furina/assets/` | 可替换图片：background.jpg、character.png、logo.png、avatar.png、favicon.png |
| `dist/furina-mail-skin-1.0.0.zip` | 安装包：解压到 Roundcube 的 `skins/` 目录 |
| `dist/furina-mail-1.0.0-完整包.zip` | 主题 + 全部文档 + 构建工具 + 预览 |
| `docs/1Panel安装与升级.md` | 安装、启用、升级、回滚到 Elastic |
| `docs/图片替换指南.md` | 五张图片的规格与替换方法 |
| `docs/动效与玻璃参数.md` | 液态玻璃六层参数、动效时长与曲线、可调项 |
| `docs/测试报告.md` | 测试范围、结果、三轮审查记录、已知限制 |
| `docs/design-system.md` | 设计系统（第二阶段） |
| `preview/` | 三个交互预览（登录、浅色、深色），`python3 -I tools/serve.py 4917 preview` |
| `tools/build-skin.sh` | 改了 `styles/src/*.less` 或图标后重新构建（服务器上不需要） |
| `tools/build-icons.mjs` | 从 `preview/js/icons.js` 生成 `skins/furina/icons/*.svg` |
| `tools/test-env/` | 本地测试用的假 IMAP/SMTP（仅开发用） |
