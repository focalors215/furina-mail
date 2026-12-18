# Furina Mail — Roundcube skin

A child skin of **Elastic** for Roundcube Webmail 1.7: Liquid Glass on the functional
layer (rail, toolbars, menus, dialogs, toasts, login panel), opaque content surfaces,
a deep-sea / sapphire / glacier / shallow-water / champagne palette, and a quiet motion system.

Roundcube 1.7 的 Elastic 子皮肤。玻璃材质只用于功能层（导航、工具栏、菜单、对话框、提示、登录面板），
邮件列表与正文保持不透明；配色取自深海蓝、宝石蓝、冰川白、浅水蓝、香槟金。

## Contents / 目录

| Path | Purpose |
| --- | --- |
| `meta.json` | Skin definition (`"extends": "elastic"`), favicon link, localization |
| `config.css` | **User configuration** — composition, glass, radii, motion, accent. No build needed |
| `assets/` | **Replaceable images**: `background.jpg`, `character.png`, `logo.png`, `avatar.png`, `favicon.png` |
| `styles/styles.min.css`, `styles/embed.min.css` | Elastic compiled with the Furina palette (`tools/build-skin.sh`) |
| `styles/tokens.css`, `glass.css`, `furina.css`, `login.css` | Design tokens, Liquid Glass material, skin layer, login scene |
| `styles/src/` | LESS sources for the compiled files (palette) |
| `furina.js` | Presentational behaviour only (sheen, refraction, indicators, login states) |
| `templates/` | `login.html` plus three includes (`layout`, `menu`, `footer`); everything else is Elastic's |
| `icons/` | Line icons used as CSS masks |
| `localization/` | Skin labels (en_US, zh_CN, zh_TW) |
| `watermark.html` | Empty reading-pane state |

Install, upgrade and rollback: see `docs/1Panel安装与升级.md` in the release package.

## What it never does / 不做的事

- Never changes form fields, requests or commands; the login form is Roundcube's own.
  Besides the skin settings it shares with Elastic, the only setting it adds is the product name (`product_name: "Furina Mail"` in `meta.json`),
  which Roundcube applies over the server's own value while this skin is active.
- Never stores usernames or passwords (no cookies, no local storage).
- Never restyles the inside of HTML mail bodies. In dark mode the paper can be dimmed
  slightly (`--html-mail-dim` in `config.css`, set `1` to turn off).

## License and credits / 许可与署名

This skin is derived from the **Elastic** skin by the Roundcube Dev Team
(Aleksander Machniak and contributors) and is distributed under the same
**Creative Commons Attribution-ShareAlike 3.0** license
(<http://creativecommons.org/licenses/by-sa/3.0/>). Elastic's credits are kept here as
its license requires.

Elastic bundles Font Awesome Free (SIL OFL 1.1 / CC BY 4.0) and Bootstrap (MIT); they are
loaded from the Elastic folder and are not redistributed in this skin.

The placeholder images in `assets/` were generated for this project. Character artwork
is not included: upload your own `assets/character.png` you are entitled to use.
