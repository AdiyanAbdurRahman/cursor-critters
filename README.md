# Cursor Critters

A cartoon cat, duck or chicken that follows your cursor around Windows. They look like stickers but are fully 3D.

**[Download for Windows](https://github.com/AdiyanAbdurRahman/cursor-critters/releases/latest/download/Cursor-Critters-Setup.exe)** or see [all versions](https://github.com/AdiyanAbdurRahman/cursor-critters/releases).

![The cat house, duck nest and chicken coop, empty and with each character asleep inside](docs/homes.jpg)

## What they do

- Walk or run after your pointer, and turn to face any direction
- Paw, nibble or peck when you click, and hang on when you drag
- Sit down when you stop moving, then run to a house or nest at the bottom left of the screen to sleep
- Let every click through to whatever is underneath

In the studio you can spin each character around in 3D and change colors, patterns, collars, hats and glasses.

![The studio window](docs/studio.png)

The character needs less than 1 MB of memory. Only the studio is bigger, and it closes completely when you close its window.

Press **Ctrl + Alt + C** to hide or show your character. To quit, use the icon near the clock.

## Installing

Run the installer and pick a folder. It doesn't need administrator rights.

The app isn't signed yet, so Windows may say "Windows protected your PC". Click **More info**, then **Run anyway**. If you'd rather not, you can build it yourself from this code.

The app reads your pointer position and whether a mouse button is down, so the character can react. It doesn't read the keyboard, apart from its own shortcut, and has no accounts or analytics.

Each time it starts, it asks GitHub once whether there is a newer version. If there is, it shows what's new and offers to update; choose **Not now** to stay on the one you have. Nothing about you is sent, and it uses the network for nothing else.

## Linux

There is a separate Linux version in [`linux/`](linux), written in [Blood](https://blood-lang.org), with the same characters, studio, habits and pointers.

![The studio on Linux, and characters on GNOME, KDE and Hyprland](docs/linux.jpg)

| Desktop | Follows you | Pointer styles | Ctrl + Alt + C |
|---|---|---|---|
| Any X11 session | Yes | Yes | Yes |
| GNOME | Yes, with the extension that comes with it | Yes | Yes |
| KDE Plasma | Yes | Yes | Yes |
| Hyprland, Sway | Yes | Yes | Bind a key to `cursor-critters toggle` |
| labwc, COSMIC | Yes | No | Bind a key to `cursor-critters toggle` |

Other Wayland desktops work if they offer `ext-image-copy-capture`, which reports where the pointer is.

You need Blood 0.0.25, Clang 16 or newer, and a few development packages:

    # Fedora
    sudo dnf install clang libX11-devel libXfixes-devel libXrandr-devel libXcursor-devel libglvnd-devel
    # Debian and Ubuntu
    sudo apt install clang libx11-dev libxfixes-dev libxrandr-dev libxcursor-dev libegl-dev libgles-dev

Then build and install it for your user:

    linux/install.sh

On GNOME, log out and back in once. `linux/install.sh --uninstall` removes it.

On Wayland desktops other than GNOME, characters see clicks only over X11 programs. To let them see every click, allow reading mice, but not keyboards:

    sudo cp linux/70-cursor-critters.rules /etc/udev/rules.d/
    sudo udevadm control --reload && sudo udevadm trigger --subsystem-match=input

## Building for Windows

You need [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm start

The character itself is `native/pet.exe`, which is included ready-made. To build it from `native/pet.cpp`, install the Visual Studio C++ build tools and run `npm run native`.

To make the installer, put [NSIS](https://nsis.sourceforge.io) on your PATH, then run `npm run package`. It appears at `out/Cursor-Critters-Setup.exe`.

## Contributing

Ideas, bug reports and new characters are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled parts keep their own licenses: Electron and three.js (MIT), and the Grandstander and Figtree fonts (SIL Open Font License 1.1).
