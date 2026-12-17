#!/bin/sh
# Regenerates mail-dark.html from mail-light.html (same markup, dark appearance).
cd "$(dirname "$0")"
sed -e 's/<html lang="zh-CN">/<html lang="zh-CN" class="dark-mode">/' mail-light.html > mail-dark.html
