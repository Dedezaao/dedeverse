#!/usr/bin/env bash
set -euo pipefail
uuid=dedeverse@dedezaao.github.io
gnome-extensions disable "$uuid" 2>/dev/null || true
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
rm -f -- "$dest/metadata.json" "$dest/extension.js" "$dest/stylesheet.css" "$dest/assets/avatar.webp" "$dest/assets/comic-background.svg" "$dest/assets/hero-frame.svg" "$dest/assets/hero.png" "$dest/assets/clock-background.svg" "$dest/assets/card-texture.svg"
for glyph in 0 1 2 3 4 5 6 7 8 9 colon; do rm -f -- "$dest/assets/digits/$glyph.png"; done
rm -f -- "$dest/assets/background.webp" "$dest/assets/hero-background.webp" "$dest/assets/card-texture.webp" "$dest/assets/clock-background.webp"
for icon in chatgpt github gmail spotify agenda; do rm -f -- "$dest/assets/icons/$icon.svg"; done
rmdir -- "$dest/assets/icons" 2>/dev/null || true
rmdir -- "$dest/assets/digits" 2>/dev/null || true
rmdir -- "$dest/assets" "$dest" 2>/dev/null || true
echo 'DEDEVERSE removed. Log out and back in if needed.'
