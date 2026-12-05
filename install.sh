#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
uuid=dedeverse@dedezaao.github.io
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
gnome-shell --version | grep -Eq 'GNOME Shell 50(\.|$)' || { echo 'GNOME 50 required'; exit 1; }
for file in background.webp hero-background.webp card-texture.webp clock-background.webp hero.png; do
    [[ -s "assets/$file" ]] || { echo "Missing Art Pack: assets/$file"; exit 1; }
done
for glyph in 0 1 2 3 4 5 6 7 8 9 colon; do
    [[ -s "assets/digits/$glyph.png" ]] || { echo "Missing glyph: $glyph"; exit 1; }
done
gnome-extensions disable "$uuid" 2>/dev/null || true
mkdir -p "$dest/assets"
install -m 644 metadata.json extension.js stylesheet.css "$dest/"
install -m 644 assets/comic-background.svg assets/hero-frame.svg assets/clock-background.svg assets/card-texture.svg "$dest/assets/"
if [[ -f assets/avatar.webp ]]; then install -m 644 assets/avatar.webp "$dest/assets/"; fi
if [[ -f assets/hero.png ]]; then install -m 644 assets/hero.png "$dest/assets/"; fi
# Optional local Art Pack. Retain SVG defaults when images are absent.
for pair in 'comic-background.svg:background.webp' 'hero-frame.svg:hero-background.webp' 'card-texture.svg:card-texture.webp' 'clock-background.svg:clock-background.webp'; do
    old="${pair%%:*}"; new="${pair#*:}"
    if [[ -f "assets/$new" ]]; then
        install -m 644 "assets/$new" "$dest/assets/"
        sed -i "s|assets/$old|assets/$new|g" "$dest/stylesheet.css"
    fi
done
mkdir -p "$dest/assets/digits"
for glyph in 0 1 2 3 4 5 6 7 8 9 colon; do
    if [[ -f "assets/digits/$glyph.png" ]]; then
        install -m 644 "assets/digits/$glyph.png" "$dest/assets/digits/"
    fi
done
mkdir -p "$dest/assets/icons"
install -m 644 assets/icons/*.svg "$dest/assets/icons/"
echo "Installed: $dest"
echo 'Log out and back in on Wayland, then run:'
echo "gnome-extensions enable $uuid"
