# Origin Story — experimental build
GNOME 50 only. Test in an approved personal or nested session first.
Run node --input-type=module --check < extension.js and bash -n install.sh uninstall.sh (syntax only).
Install with bash install.sh, log out/in, then gnome-extensions enable dedeverse@dedezaao.github.io.
Open the native clock menu. Verify native notifications, calendar, and the added panel. Check clock, Spotify metadata and previous/play-pause/next, restart Spotify, focus timer and reset, resource readings, links, and disable/re-enable. Disable immediately if the layout or shell behaves unexpectedly.
Diagnostics: gnome-extensions info dedeverse@dedezaao.github.io ; journalctl --user -b -o cat | grep -i dedeverse
Rollback: bash uninstall.sh.
Optional local avatar: place a WebP image in assets/avatar.webp before installing; ignored by Git. No personal assets included.
Limitations: native calendar remains unchanged; Google events require GNOME Online Accounts. Album art, weather, email counts and full mockup styling are not implemented. No runtime validation yet. Disk metric refers to home filesystem.
