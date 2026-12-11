## What's new in 0.6.3

**Large talks are fast again.** On a 57-slide seminar with 40 plots and 28 figures, going to another slide took 4 to 7 seconds; it now takes a few hundredths of a second, and the talk opens about four times sooner. Only the thumbnails you can see are drawn, and one is drawn again only when what it shows changed; a plot is computed once and shared by the slide and its thumbnail; texts and formulas already typeset are reused; pictures are read in the background after the first slides show. Moving with the arrow keys keeps the current thumbnail in view, and in the source view the slide follows the cursor once it stops (holding an arrow key no longer redraws at every object it passes).

**Find and replace.** Ctrl+F finds, Ctrl+R finds and replaces: in the words you wrote (names, notes, texts, labels, columns, table cells) or in the whole `.gl` text; match case, whole words, regular expressions (`$1` in the replacement); in the whole talk, this section or this slide. Replace all is one undo step, and a replacement that would break the file is refused.

- In the source view, Ctrl+Z goes on into the app's history once its own is used up (each applied edit a step), and Ctrl+Y redoes.
- Selecting an object on a slide with plots no longer computes the plots again (a click on a slide with step-by-step curves went from a third of a second to a few hundredths).
- The source view closes when another project is opened or shown (it showed the previous one).
- If something looks wrong on screen, Ctrl+K → *Draw without caches* draws everything again each time: if the problem goes away, please report it.

## What's new in 0.6.2

**Sliders that start where you set them.** A slide's inputs (sliders, number boxes) start at their own value each time the slide is shown. Several sliders of one variable on different slides each keep their own start (the last one in the file used to win for all). The editor, the thumbnails, the exported HTML and its PDF all show each slide so; a value moved by hand carries on to the next slides that have no input of that name.

**Plots follow sliders without blinking.** A heatmap no longer flashes empty while it redraws, and a plot is drawn again only when a variable it uses changes.

- A slider's or number box's step size is now `increment:`, and `step:` is the click it appears at, as for any other object (older files with only `step:` still work).
- A connector's own visible condition hides it even while the objects it joins are shown.
- A script plot's title follows the variables; axis limits given the wrong way round are swapped, with a note.
- Plot legends: a label no longer carries paragraph margins, so the rows of a legend sit close together.

Everything new in 0.6.0 (pages and sites, one file in several versions and languages, links and buttons, the search box…) is described on [its release page](https://github.com/agussomacal/GluonSlides/releases/tag/v0.6.0).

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
