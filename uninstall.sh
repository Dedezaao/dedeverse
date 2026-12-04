#!/usr/bin/env bash
set -euo pipefail
uuid=dedeverse@dedezaao.github.io
gnome-extensions disable "$uuid" 2>/dev/null || true
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
rm -f -- "$dest/metadata.json" "$dest/extension.js" "$dest/stylesheet.css" "$dest/assets/avatar.webp" "$dest/assets/comic-background.svg" "$dest/assets/hero-frame.svg" "$dest/assets/hero.png" "$dest/assets/clock-background.svg" "$dest/assets/card-texture.svg"
rmdir -- "$dest/assets" "$dest" 2>/dev/null || true
echo 'DEDEVERSE removed. Log out and back in if needed.'
