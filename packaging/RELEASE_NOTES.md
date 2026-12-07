## What's new in 0.6.1

**New objects where you want them.** The toolbar and the search box (Ctrl+K) put a new object in the middle of what you are looking at, free to drag where it goes (on a long page it no longer lands far below, out of sight). Or **right-click → ＋ Add here**: choose a kind, then what to add, or search for it, and it appears where you clicked; clicked inside a glue, it hangs from that glue.

**Objects hidden under others.** Right-click where objects overlap and the menu ends with **Select**: every object under the pointer, the top one first (a scrollable list when there are many). Or select an object and press **Tab** / **Shift+Tab** to go to the next / previous one, even one hidden completely.

- **Powered by GluonSlides**: a built-in macro in every project's Macros menu (the icon and name, linked to the project's page, black or white by what is behind it). A new presentation starts with it in the middle of its second slide, after a blank first one: delete it or move it to the end. A new page or site shows it small under the exported page, like a footnote (Project settings → Presentation to turn it off).
- Fixes: the format bar over selected words (bold, colours…) closes with Esc or a click elsewhere; it could stay on screen until the app was closed.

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
