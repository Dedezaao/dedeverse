#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
uuid=dedeverse@dedezaao.github.io
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
gnome-shell --version | grep -Eq 'GNOME Shell 50(\.|$)' || { echo 'GNOME 50 required'; exit 1; }
gnome-extensions disable "$uuid" 2>/dev/null || true
mkdir -p "$dest/assets"
install -m 644 metadata.json extension.js stylesheet.css "$dest/"
install -m 644 assets/comic-background.svg assets/hero-frame.svg assets/clock-background.svg assets/card-texture.svg "$dest/assets/"
if [[ -f assets/avatar.webp ]]; then install -m 644 assets/avatar.webp "$dest/assets/"; fi
if [[ -f assets/hero.png ]]; then install -m 644 assets/hero.png "$dest/assets/"; fi
echo "Installed: $dest"
echo 'Log out and back in on Wayland, then run:'
echo "gnome-extensions enable $uuid"
