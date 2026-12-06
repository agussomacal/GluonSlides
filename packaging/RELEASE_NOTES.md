## What's new in 0.6.0

**Pages and sites, not only slides.** The start screen makes three kinds of file. A **page** is one long sheet that scrolls (a write-up, a project page, an interactive post): a minimap and an outline to move around, objects that fade in as the reader reaches them, and a **scroll stepper** whose steps and variables follow the scrolling (plots that change as the text goes on). On a phone the exported page is laid out again so it stays readable. A **site** ties pages and talks together: its files as cards to order and group, and a menu (tabs on top, a list on the side, or none) on every exported page.

**One file, several versions.** The same talk or page in several languages, or for several audiences (general, expert), without copies to keep in step: each object says only what differs in a version, and a selector in the toolbar chooses the one shown and edited. The **🌐 Translations** table lists every text with a column per language (and a CSV for a translator); **Translate** fills in what is missing on your computer (offline models, downloaded once), each result marked *to review* until you check it, and marked again if the original changes. Export one HTML file where the reader picks the language, a PDF per language, or present and switch language live with **L**.

- **Links and buttons**: any object can link to another file, to a named object in it, or to an address; `[words](target)` in a text; a **button** element. Copy a link from a tab, a site's card or an object, and paste it on an object, as a button or as a text.
- **Export as one file or a folder**: HTML is one file holding the project and every file it links to (to send); a page or a site can also be a folder of files to put online, links rewritten. **▶ Preview** (F5) shows a page or a site as exported, at full, tablet or phone width, without writing anything.
- **The search box, Ctrl+K** (or the field at the top right): type what you want and press Enter: an object to add (*grid* finds the table), a command, a settings tab, a slide, a named object, a variable, a macro, or *how …* for a short **Show me how** tour that opens the settings and menus for you.
- **Tutorials for slides, a page and a site**, in English, French and Spanish (opened in your computer's language), each also an example of a file in several languages.
- **Theme libraries**: a `.gl` imported by several files can hold their colours, defaults and styles, so a page and a talk share one look. Headings' sizes and colour are set once for the project (`.markdown`).
- **From the command line**: `gluonslides build Talk.gl` writes the HTML (`--pdf` the PDF too, `--files` a folder of files) without opening the window, refreshing linked figures and data first, so a script can rebuild the slides when its results change.
- In the source view of a page, the line under the cursor scrolls the page to its object.
- Fixes: plots stay inside their rectangle (a plot and its thumbnail no longer share a clip); an object whose position or size isn't a number is repaired instead of lost.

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
