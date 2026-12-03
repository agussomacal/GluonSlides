## What's new in 0.5.0

**Layouts and glue: slides that arrange themselves.** A **glue** is a box or a line that places the objects hanging from it: in a row, a column or a grid, packed or spread out, at their own size or fitted to it, so you drop things in and they line up. A **layout** is a set of glues (title and content, two columns, figure and text…): pick one for a slide and its objects take their places, no x / y needed. Eleven layouts come with the app; save your own for this project (`layouts.gl`) or for all your projects (*My layouts*), and masters offer the layouts that suit them first. Right-click an object to hang it on a glue or free it.

- **Drawings kept apart**: big paths (imported logos, outlines, long freehand strokes) go to the project's `drawings.gl`, and each slide keeps a one-line instance, so the slides stay short to read. A path can also be drawn from two columns of a CSV, and follows the file like a plot does. Keynote curves come over as exact Béziers.
- **Colours from variables in text**: `\textcolor{.runcol.adam}{…}` (also `\color`, `\highlight`, `\colorbox`, in math too); the format bar shows the colour keys' colours.
- **Ctrl+click to go to a definition** in the source view: a macro or drawing instance goes to its `.define`, a slide's `layout:` to its `.layout`, an `.import` to that file (as variables already did).
- **Right-click a panel field → Follow a variable…** (and *Stop following*), for objects and plot layers; suggestions fit the field (numbers, colours, conditions, a record's keys).
- **Plot scripts read Python as Python**: `#` inside strings, `1 < x < 3`, `round` to even, f-string formats (`{n:03d}`, `{x:+.2e}`), indexing with lists and masks, `fill_between(where=…)` with several regions, more keyword arguments (`axhline(y=…)`, `ylim(bottom=0)`, `bar(x=…, height=…)`).
- **Code shows commands as written**: `` `\cite{key}` `` or a code block shows the command, without running it or counting it as cited.
- New text boxes take the last alignment you chose (else the project's default, left).
- **The tutorial** has new slides on layouts and glue, references and the bibliography, macros and the library files, and a *Try it* slide to drop a CSV on.
- Import: *Cancel* discards what was being imported. 🗂 Project files: *Merge all* safe duplicates at once.
- The mouse wheel anywhere over the toolbar scrolls it when the window is narrow.
- Many smaller fixes (citations in columns, tables and masters; text that survives saving exactly; pasting objects hanging on glues).

## Download

| System | File | Or, without installing |
|---|---|---|
| Windows 10/11 (64-bit) | `GluonSlides-…-windows-x64-setup.exe` | `…-windows-x64.zip` |
| macOS (Apple Silicon: M1 and later) | `GluonSlides-…-macos-arm64.dmg` | |
| Linux (64-bit) | `GluonSlides-…-linux-x86_64.AppImage` | `…-linux-x86_64.tar.gz` |

These builds are not signed yet, so the system warns the first time you open them.

### Windows

1. Run `…-setup.exe`. If Windows says *"Windows protected your PC"*: click **More info → Run anyway**.
2. It installs for your user only (no administrator rights), adds GluonSlides to the Start menu, and optionally a desktop shortcut. Uninstall it from *Settings → Apps*.

Without installing: unzip `…-windows-x64.zip` anywhere and double-click `GluonSlides\GluonSlides.exe`.

The window uses Microsoft Edge WebView2, included in Windows 10 and 11.

### macOS

1. Open the `.dmg` and drag **GluonSlides** to **Applications**.
2. Open it. macOS says it can't check the app: click **Done** (not *Move to Bin*).
3. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to *GluonSlides*, then confirm.

If macOS says the app *"is damaged"*, run this once in Terminal, then open it again:

```bash
xattr -dr com.apple.quarantine /Applications/GluonSlides.app
```

### Linux

Make the AppImage executable (file properties → *Allow executing as program*, or `chmod +x GluonSlides-*.AppImage`) and double-click it. On first start it adds GluonSlides to your applications menu; to undo, delete `~/.local/share/applications/gluonslides.desktop`.

If double-clicking does nothing, run it from a terminal to see why. Where FUSE isn't available (some containers), `./GluonSlides-*.AppImage --appimage-extract-and-run` works; or use the `.tar.gz`:

```bash
tar xzf GluonSlides-*-linux-x86_64.tar.gz
./GluonSlides/GluonSlides
```

It uses the desktop's own GTK and WebKitGTK. If the window doesn't open, install them (Ubuntu/Debian: `sudo apt install gir1.2-webkit2-4.1`; Fedora: `sudo dnf install webkit2gtk4.1`). Tested on Ubuntu 22.04 and later.

### All systems

- Exporting a **vector PDF** uses Chrome, Chromium or Edge if one is installed; otherwise an image-based PDF is made.
- **PDF/EPS figures** need Poppler (`pdftoppm`).
- Recent projects and settings are kept in your user folder, not in the app: deleting the app keeps them.

Problems? Please open an issue with your system, what you did, and what happened.
