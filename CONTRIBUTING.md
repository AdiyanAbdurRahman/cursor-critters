# Contributing

1. For anything bigger than a small fix, open an issue first so we can agree on it.
2. Fork the repository and make a branch.
3. Run `npm install`, then `npm start`, and try your change on Windows.
4. Open a pull request saying what changed. For anything visual, add a screenshot.

By contributing, you agree that your work is shared under the [MIT License](LICENSE).

## Where things are

| File | What it does |
|---|---|
| `src/lib/species.js` | Body shapes, colors, patterns and ready-made looks |
| `src/lib/character.js` | Poses, animation and accessories |
| `src/lib/follower.js` | Chasing, resting, clicking, dragging and bedtime routines |
| `src/lib/home.js` | The house and nests |
| `src/lib/shaders.js` | Ink lines, paint, coat patterns and the sticker border |
| `src/lib/sdf.js` | Turns the body shapes into 3D models |
| `src/lib/stage.js` | Camera, drawing and small effects such as stars and Zs |
| `src/lib/bake.js` | Turns a finished character into a file for the pet |
| `native/pet.cpp` | The character on the desktop: habits, poses and drawing |
| `native/paint.h` | The look, as in `shaders.js` |
| `native/pet-window.h` | Its windows, tray icon and main loop |
| `native/app.h` | Settings, pointers, starting with Windows, the update check and opening the studio |
| `src/studio.js` | The studio window |
| `src/main.js` | Opens the studio |
| `src/settings.js`, `src/pets.js` | The settings file, and keeping the pet's files up to date |
| `src/updater.js`, `src/update.js` | What's new in an update, and installing it |

On Windows this is two programs. `Cursor Critters.exe` (`native/`) is always running and draws the character itself, so it stays under 1 MB. The studio (`src/`, Electron and three.js) runs only while its window is open. They share `%APPDATA%\Cursor Critters\settings.json`, and the studio puts ready-to-draw models in the `pets` folder next to it.

Habits, poses and the look exist in both: JavaScript for the studio's preview, C++ for the desktop. Change both.

## The Linux version

`linux/` is a separate program in Blood that shares no code with the Windows one, so a new character or habit has to be added to both.

| Folder in `linux/src` | What it does |
|---|---|
| `species` | Body shapes, colors, looks and homes |
| `shape` | Turns body shapes into 3D models |
| `critter` | Poses, animation and accessories |
| `follower` | Chasing, resting, clicking, dragging and bedtime |
| `stage` | Camera, shaders, drawing and small effects |
| `display`, `native` | X11 windows, OpenGL and the C functions behind them |
| `finder` | Where the pointer is, on each kind of desktop |
| `mice` | Mouse buttons, where the desktop hides them |
| `cursor` | The sticker arrow and small dot |
| `host` | Which desktop this is |
| `link` | Messages between the app, the studio, the command line and the GNOME extension |
| `desktop` | The app: the character on the desktop |
| `studio`, `ui` | The studio window |

In `linux/`, run `blood test` for the tests and `blood run` to start it. To see every look, pose or home in one picture:

    blood run critters.dev.sheet.main -- sheet.ppm looks

`gnome-extension/` is JavaScript because GNOME loads nothing else. After changing it, log out and back in.

## Adding a character

1. Add its body, bones, colors and looks to `SPECIES` in `src/lib/species.js`. Characters are described with simple blobs that get blended together, so there are no model files.
2. Give it a coat pattern in `src/lib/shaders.js`.
3. Two-legged characters can reuse `poseBird` and four-legged ones `poseCat` in `src/lib/character.js`.
4. Add a home in `src/lib/home.js` and a bedtime routine in `src/lib/follower.js`.
5. Do the same in `native/pet.cpp`, and add its name to the tray menu in `native/pet-window.h`, to `SPECIES` in `native/app.h`, to `ALL` in `src/pets.js`, and to `VERB` in `src/studio.js`.

When a model changes, raise `VERSION` in `src/pets.js` so everybody's files are made again.

## The native program

`native/pet.exe` is in the repository because the installer is built where it can't be. After changing anything in `native/`, rebuild it on Windows with the Visual Studio C++ build tools, and commit `pet.exe` and `pet.sum` too:

    npm run native

`npm run package` stops if they don't match the source code. To check that it is still light, run `dev\bench.ps1`.

## Releasing for Windows

Installed apps look at the latest GitHub release when they start, and offer it if its number is higher than theirs.

1. Raise `version` in `package.json`, for example to `1.2.0`, and run `npm run package`.
2. Make a GitHub release tagged `v1.2.0`, with three numbers, and attach `out/Cursor-Critters-Setup.exe` under exactly that name.
3. Describe the changes in the release notes. People see them in the update popup, and when they hover over the studio's update icon.

Drafts and pre-releases are never offered.

## Checking visuals without Windows

The scripts in `dev/` draw characters to image files in `out/dev`. They need Python with Playwright and Pillow. Build with `node build.mjs dev`, then for example:

    python dev/homes.py
    python dev/bed.py cat
