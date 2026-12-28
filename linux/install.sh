#!/bin/sh
# Builds Cursor Critters and installs it for this user only.
# ./install.sh --uninstall takes it off again and leaves your settings.
set -eu
cd "$(dirname "$0")"

id=cursor-critters@linux
bin=$HOME/.local/bin
data=${XDG_DATA_HOME:-$HOME/.local/share}
extension=$data/gnome-shell/extensions/$id
entry=$data/applications/cursor-critters.desktop
icon=$data/icons/hicolor/256x256/apps/cursor-critters.png

"$bin/cursor-critters" quit 2>/dev/null || true

if [ "${1:-}" = --uninstall ]; then
    rm -f "$bin/cursor-critters" "$entry" "$icon" "${XDG_CONFIG_HOME:-$HOME/.config}/autostart/cursor-critters.desktop"
    rm -f "$extension/metadata.json" "$extension/extension.js" "$extension/critter-symbolic.svg"
    rmdir "$extension" 2>/dev/null || true
    echo "Removed Cursor Critters."
    exit
fi

PATH=$PATH:$HOME/.blood/bin
command -v blood >/dev/null || { echo "Install Blood first: https://blood-lang.org" >&2; exit 1; }
blood pkg fetch
blood build -o build/cursor-critters

mkdir -p "$bin" "$extension" "$(dirname "$entry")" "$(dirname "$icon")"
install -m 755 build/cursor-critters "$bin/cursor-critters"
install -m 644 ../assets/icon.png "$icon"
install -m 644 gnome-extension/* "$extension/"
cat > "$entry" <<END
[Desktop Entry]
Type=Application
Name=Cursor Critters
Comment=A cartoon cat, duck or chicken that follows your pointer
Exec="$bin/cursor-critters"
Icon=cursor-critters
Categories=Utility;Amusement;
StartupWMClass=cursor-critters
END

case ${XDG_CURRENT_DESKTOP:-} in *GNOME*)
    enabled=$(gsettings get org.gnome.shell enabled-extensions)
    case $enabled in
        *"$id"*) ;;
        *"[]") gsettings set org.gnome.shell enabled-extensions "['$id']" ;;
        *) gsettings set org.gnome.shell enabled-extensions "${enabled%]}, '$id']" ;;
    esac
    if ! gnome-extensions info "$id" >/dev/null 2>&1; then
        echo "Installed. Log out and back in once so GNOME finds the extension, then open Cursor Critters."
        exit
    fi ;;
esac
[ -z "${WAYLAND_DISPLAY:-}" ] || case ${XDG_CURRENT_DESKTOP:-} in *GNOME*) ;; *)
    echo "To let your critter see every click, copy linux/70-cursor-critters.rules as the README shows." ;;
esac
echo "Installed. Open Cursor Critters from your apps, or run: $bin/cursor-critters"
