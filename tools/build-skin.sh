#!/bin/sh
# Furina Mail — build the compiled parts of skins/furina.
#
#   RC_SRC=/path/to/roundcubemail-1.7.x  LESSC=/path/to/lessc  CLEANCSS=/path/to/cleancss  tools/build-skin.sh
#
# RC_SRC   Roundcube source tree that contains skins/elastic/styles/*.less (same version as the server)
# LESSC    lessc 4.x   (npm install less@4)
# CLEANCSS cleancss 5 (npm install clean-css-cli@5), optional
#
# Only needed after changing styles/src/*.less or the icon set. The server never builds anything.
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
SKIN="$HERE/skins/furina"
: "${RC_SRC:?set RC_SRC to a Roundcube source tree}"
: "${LESSC:=lessc}"
: "${CLEANCSS:=}"

[ -d "$RC_SRC/skins/elastic/styles" ] || { echo "No Elastic LESS sources in $RC_SRC" >&2; exit 1; }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/skins/furina/styles"
ln -s "$RC_SRC/skins/elastic" "$TMP/skins/elastic"
cp -R "$SKIN/styles/src" "$TMP/skins/furina/styles/src"

build() { # entry  output
  "$LESSC" --rewrite-urls=all "$TMP/skins/furina/styles/src/$1" "$TMP/$2"
  # URLs were rewritten relative to styles/src; the output lives one level up in styles/
  sed -e 's#\.\./\.\./\.\./elastic/#../../elastic/#g' "$TMP/$2" > "$TMP/$2.fixed"
  if [ -n "$CLEANCSS" ]; then
    "$CLEANCSS" -O1 -o "$SKIN/styles/$2" "$TMP/$2.fixed"
  else
    cp "$TMP/$2.fixed" "$SKIN/styles/$2"
  fi
  echo "built styles/$2 ($(wc -c < "$SKIN/styles/$2") bytes)"
}

build elastic-furina.less styles.min.css
build embed-furina.less embed.min.css

node "$HERE/tools/build-icons.mjs"
