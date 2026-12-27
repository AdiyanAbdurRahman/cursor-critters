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

## Building

You need [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm start

To make the installer, put [NSIS](https://nsis.sourceforge.io) on your PATH, then run `npm run package`. It appears at `out/Cursor-Critters-Setup.exe`.

## Contributing

Ideas, bug reports and new characters are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled parts keep their own licenses: Electron and three.js (MIT), and the Grandstander and Figtree fonts (SIL Open Font License 1.1).
