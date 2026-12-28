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

Press **Ctrl + Alt + C** to hide or show your character. To quit, use the icon near the clock.

## Installing

Run the installer and pick a folder. It doesn't need administrator rights.

The app isn't signed yet, so Windows may say "Windows protected your PC". Click **More info**, then **Run anyway**. If you'd rather not, you can build it yourself from this code.

The app reads your pointer position and whether a mouse button is down, so the character can react. It doesn't read the keyboard, apart from its own shortcut, and has no accounts, analytics or network features.

## Linux

This fork adds a Linux version, rewritten in [Blood](https://blood-lang.org), in [`linux/`](linux). It has the same characters, studio and habits, except that it can't restyle the pointer.

It runs on GNOME with Wayland, and on any desktop in an X11 session. Wayland hides the pointer from apps, so on GNOME a small extension tells it where the pointer is. Other Wayland desktops aren't supported yet.

You need Blood 0.0.25, Clang 16 or newer, and the development files for X11, Xfixes, Xrandr, EGL and OpenGL ES:

    # Fedora
    sudo dnf install clang libX11-devel libXfixes-devel libXrandr-devel libglvnd-devel
    # Debian and Ubuntu
    sudo apt install clang libx11-dev libxfixes-dev libxrandr-dev libegl-dev libgles-dev

Then build and install it for your user:

    linux/install.sh

On GNOME, log out and back in once. Open Cursor Critters from your apps, or use the paw in the top bar. `linux/install.sh --uninstall` removes it.

## Building for Windows

You need [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm start

To make the installer, put [NSIS](https://nsis.sourceforge.io) on your PATH, then run `npm run package`. It appears at `out/Cursor-Critters-Setup.exe`.

## Contributing

Ideas, bug reports and new characters are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled parts keep their own licenses: Electron and three.js (MIT), and the Grandstander and Figtree fonts (SIL Open Font License 1.1).
