# Tests

There are two kinds of tests. Neither opens the real app window or needs a project of yours.

| Kind | Where | What it exercises | Run with |
|---|---|---|---|
| **End-to-end (browser)** | `tests/e2e/` | The editor itself, from a user's point of view: clicking, dragging, typing, menus, the `.gl` text, exports | `npm test` |
| **Backend (Python)** | `tests/backend/` | The Python functions the editor calls through `pywebview.api`: files, figures, fonts, PDF, settings | `npm run test:backend` |

## Running them

One-time setup, from the repository root:

```bash
npm install          # installs playwright-core (the browser driver), nothing else
```

Requirements: Node.js 18+, Python 3 (the project's `.venv` for the backend tests), and Google Chrome or Chromium installed. If the browser isn't found, set `CHROME_PATH=/path/to/chrome`.

```bash
npm test                         # all end-to-end suites (about a minute)
npm test -- macros lines-curves  # only some suites
npm test -- --verbose            # list every check, not just failures
npm run test:backend             # backend tests (under a second)
```

Output looks like this; the exit code is 1 if any check fails or a suite crashes:

```
ok   macros             35 passed  (4.6s)
FAIL shapes             25 passed, 1 failed  (3.2s)
       FAIL locked circle stays square on edge drag — 400x380
```

## On GitHub

`.github/workflows/tests.yml` runs everything on a fresh Ubuntu machine for every push and pull request (and by hand: *Actions → Tests → Run workflow*). It installs the Python packages from `uv.lock` (`uv sync --locked`) and the driver from `package-lock.json` (`npm ci`), downloads the app's libraries and fonts (`python -m backend.vendor_libs`, which fails if one can't be downloaded), then runs the backend and browser tests with the machine's Google Chrome. The result shows as ✓ / ✗ next to the commit; when browser tests fail, their screenshots are attached to the run as *test-screenshots*.

To run the same steps locally in a clean copy:

```bash
git clone --branch <branch> . /some/empty/folder && cd /some/empty/folder
uv sync --locked && npm ci && uv run python -m backend.vendor_libs
npm run test:backend && npm test
```

The local `Slides/` projects are not in git, so the `file-format` suite has fewer checks there.

## End-to-end tests (`tests/e2e/`)

`run.mjs` serves the repository with `python3 -m http.server` on a free port and runs each file in `suites/` in a headless Chrome, driven by [playwright-core](https://playwright.dev).

Each suite:

1. **Opens the app** (`index.html`) exactly as the desktop window does: same HTML, JavaScript and CSS.
2. **Replaces the Python backend** where needed: `window.pywebview.api` is swapped for a small fake (defined at the top of the suite) that keeps files in memory. This makes tests fast and repeatable, and lets them simulate situations that are hard to create for real (a missing `macros.gl`, a font whose licence forbids embedding...).
3. **Acts like a user**: real mouse moves, clicks (held as long as a person would where it matters), drags, typing, keyboard shortcuts.
4. **Checks the result** in three places: the app's state (the document and its editing session: `tests/e2e/page-api.js` re-exports `core/state.js` and `editor-core/`), what is drawn (computed styles, positions, fonts actually loaded), and the saved `.gl` text or exported HTML.

It prints one line per check, `PASS name` or `FAIL name — details`, plus any JavaScript errors the page raised (those also fail the suite).

### The suites

| Suite | What it checks |
|---|---|
| `page` | The page document type: New page on the start screen, its .gl (type:page, one .page), its height following its content, the outline, a canvas that fits the width and scrolls, "Appears when scrolled into view", new objects where it is scrolled to, the exported page (scaled to a narrow window, reveals on scrolling), `.page` in the source view, recents by type |
| `theme-library` | A library holding a palette, defaults and styles shared by a page and a deck: the project's own win and are the only ones it writes; a library's style is not deleted from a project, and edited it is saved in the library |
| `welcome` | The start window: recent projects appear however and whenever the Python bridge becomes ready (empty bridge at start, missed ready event, slow or failing first call, no bridge at all), opening a recent project, Open before the bridge is ready, names shown as text |
| `selection` | Rubber-band selection (drag on empty space, Ctrl to add), clicking to deselect, autosave timing |
| `groups` | Grouping (Ctrl+G), resizing scales the contents, double-click to edit inside, drag in a stretched group, Esc, ungroup bakes the scale, undo, export, paste |
| `properties-panel` | Every kind of control in the properties panel (numbers, colors, selects, checkboxes), multi-selection, figure buttons; no inline handlers or globals |
| `shapes` | Shape variants (rectangle, rounded, ellipse, circle, dot), keeping proportions (locked or Shift), resize from corners of ellipses, toolbar menus |
| `lines-curves` | Drawing lines/arrows/curves/polygons/freehand, point and corner handles, add/remove points, stroke options, export, strokes scaling in groups |
| `drawing-tools` | Drawing with human-speed clicks: the preview stays visible and shows every point, double-click/Enter/closing on the first point, no stray clicks |
| `macros` | Make macro, the Macros menu, overrides (`::name`), hidden/extra elements, editing `macros.gl`, save and reopen, missing library, Detach, loops |
| `site` | The site type: its .gl (lines in order, `.menu`) and the list's edits, the menu (tabs on top with dropdowns for groups, a list on the side with previous / next, none; addresses; in a browser: dropdown on hover and focus, ☰ on a phone, the side list beside the page; a talk's link back), New site, the cards (kinds read from the files, click: the properties pane, double-click: open, drag a page or a section with its pages, the right-click menu, ＋ Section, New page / talk next to the site, remove), links by copying (a card, a tab, an object; pasted on an object, as a button or a text, while typing), the app's Export HTML of the whole site (a folder of files, and one file), and `app.py build site.gl` (`--files`, and one file) |
| `button` | The button element: its .gl read and written back, added from the Interactive menu, drawn with its label, its panel (Label, Shape), exported focusable with its link and the hover / pressed looks, Enter on it following the link in a deck |
| `slide-clipboard` | Slides copied, cut and pasted (new ids, glues followed), not while a master is edited, finding an object on a master or on a slide |
| `bundle` | One-file export: a page and the files it links to (transitively) in one file, a file alone without a shell, shared blocks stored once, no local paths; opened in a browser: links switch inside it, the address, Back, a deck from a link (← Back, Esc), a missing file said; ▶ Preview in the app (unsaved edits, links inside, phone width, an outside address, Esc) and Export HTML's choice |
| `links` | Links: what a target is and its exported address, link: on any object read and written, the 🔗 badge and the panel's Link to, a file opened at its named object, a click on a link in text not leaving the app (Alt+click follows), the build's check of broken links, the exported page and deck following them |
| `macro-editing` | Editing an instance on the canvas (changes become overrides), Reset to macro, Edit definition, Go to definition, menu thumbnails, autocomplete |
| `dropdowns` | The styled option lists (mouse, keyboard, Esc, click outside) |
| `fonts` | Font list sections, search, previews, built-in/project/system fonts on the canvas and embedded in exports |
| `font-licences` | Licence notices under the font list, not embedding restricted fonts, export warnings |
| `font-inheritance` | The chosen font reaches the text (and thumbnails); math keeps its fonts; the UI keeps its own font |
| `project-defaults` | Project defaults: inheritance, the settings dialog, overriding and ↺, converting old projects, undo, export, macros |
| `project-object` | A deck compiled from its object (`core/project.js`) while another project with clashing names is open exports exactly as the deck opened; the open project is left as it was |
| `panel-labels` | Labels stay on one line, so fields never move when a value becomes overridden |
| `styles-colors` | Named styles and theme colors: the color picker, opacity, editing/renaming/removing colors, styles from elements, cascade, file format, export |
| `presenting` | Build steps (field, badge, saving), speaker notes, Present mode (keys, steps, black screen, go to slide, Esc back on the right slide, F5/Shift+F5), the exported viewer, printing and the PDF (one page per step, also in the image-based fallback); the presenter view: two screens, S to switch, both windows following each other, Black only for the audience, timer, the audience page (`present/audience.html`), and S in the exported HTML |
| `citations` | BibTeX accents and names, `\cite` / `\citet` / `\citep` with page notes in both styles, the reference list, unknown keys (highlight, ⚠ count, dialog, export warning), `\cite{` autocomplete on the canvas and in the inspector, long reference lists continuing on extra slides (canvas badge, export, PDF, presenting) and `\printbibliography[from-to]` |
| `fields` | Fields (`\slidenumber`, `\sectiontitle`, `\tableofcontents`...) per slide on the canvas, thumbnails and exports, numbering with continuation pages, sections (`.section`, Section field, sidebar headers and folding), Fields ▾, Project settings → Presentation, `\` autocomplete on the canvas and in the inspector |
| `masters` | Master slides: creating and editing one on the canvas, drawn under every slide (canvas, thumbnails, export), fields with each slide's values, `master:none` and several masters, rename/delete, the `.gl` format, undo, slide shortcuts off while editing one |
| `figures` | Pasting an image (saved into `figures/`, centred, in proportion), copy/paste of objects unaffected, linked figures redrawn when the original changes (periodic check, once per change), the sync option and ↻, figures on master slides loaded |
| `markdown-math` | Math in text boxes reaches KaTeX untouched by Markdown: `\\` row breaks, `*` and `_` in formulas, math in lists and tables, escaped `\$` (outside and inside math) |
| `import-talk` | Import Talk dialog (fake backend): file and folder, PDF options only for PDFs, building and opening the project (size, author, steps, sections, notes, masters, macros, bibliography), warnings before opening, the PDF component asked for first (and declining), errors |
| `columns` | Columns element: adding it, 60/40 drawing, editing one column (double-click, Tab, Esc, click outside), dragging a divider, presets and column count (text kept), alignment, the `.gl` format (`.column` lines, escaping) read back, Markdown images from the project, export, the project's text font |
| `tables` | Table element: adding it, editing cells (Tab, Enter, Esc, a row added past the end), picking a cell, rows and columns, row / column / cell styles, number formats, borders and stripes, column widths, the `.gl` format (escaped `|`, line breaks) read back, CSV import, a linked CSV that changes, unlinking, pasting spreadsheet cells, export |
| `open-file` | Started with a `.gl` file (double-click): the page asks the backend for it and opens the project; without one the start screen stays |
| `update-notice` | "A new version is available": the notice and its buttons (Download, Skip this version, Don't check, ×), the version and checkbox on the start screen, no notice when up to date |
| `paste-drop` | In the app (fake backend): Ctrl+V of a screenshot, of copied image files or of text (a new text box) through the backend, Ctrl+C replacing the system clipboard, Ctrl+V in a text field left alone; dropped files never opening in the window (also when given only as `file://` uris, or as a web address), images added where dropped and linked to the original (also when the backend sends the drop, without duplicates), replacing a figure, non-images refused, text dragged into a text field left alone |
| `arrange` | Align on the slide and to each other, distribute, undo, layer order (buttons, disabled states, Ctrl+[ ]), locking (no drag/arrows/align, a drag on it selects with a rectangle, a click selects it, `locked:yes`, Ctrl+Shift+L), smart guides while moving, resizing and moving several, Alt to place freely |
| `golden` | `app.py build` (headless, the real backend, through `compile.html`: no editor loaded): the decks of `tests/golden/decks/`, the tutorial and the example export exactly as `tests/golden/expected/` (inlined libraries left out); the project left as it was; linked tables, plot data and figures following their originals (outside the project) before compiling, their copies updated, the `.gl` not written; the same HTML twice; `--pdf`; a missing file; `--help`. `GOLDEN_UPDATE=1` writes new expected files |
| `code-editor` | The code editor's providers (`code-editor/`): asked in order, directive names gathered from all, the format's / slides' / macros' / layouts' / variables' / plot's suggestions, Ctrl+click definitions, a provider added and removed from outside; and the registry run in Node, without the app |
| `architecture` | The import rules between folders (no browser): no new breach beyond `tests/e2e/architecture-known.txt`, and no line there that no longer happens; the compile page reaches no editor or interface, and draws the same element types as the app |
| `format-node` | The `.gl` format in Node, no browser (`core/gl/`, `elements/lang.js`): every test file reads and writes back stably, and the elements whose type has a language come out as in the app |
| `file-format` | The `.gl` files in `fixtures/` (and your local `Slides/` projects, if present) parse, keep their content and round-trip; friendly errors |

### Fixtures

`tests/e2e/fixtures/` holds test projects:

- `everything.gl` uses every feature of the format (palette, defaults, styles, a macro definition, groups, paths, overrides, escaped body lines, speaker notes, build steps, sections, author and date, a master slide).
- `legacy-unindented.gl` is in the format older versions saved (text bodies not indented).

If a change to the format makes `file-format` fail, either the change broke reading old files or the fixture needs updating on purpose.

### Writing a new suite

Copy a short suite (e.g. `panel-labels.mjs`) into `suites/`. The essentials:

```js
import { launchBrowser, BASE_URL } from '../helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const out = [];
const check = (name, ok, details = '') => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${details !== '' ? ' — ' + details : ''}`);

await page.goto(`${BASE_URL}/index.html`);
await page.evaluate(async () => (await import('/ui/project.js')).openSampleProject());
// ... act like a user, then:
check('something works', true);

console.log(out.join('\n'));
console.log('--- errors ---\n' + (errors.join('\n') || '(none)'));
await browser.close();
```

Suites can import the app's own modules inside `page.evaluate(...)` (as above) to set up a situation quickly or to read the state. Screenshots go to `tests/e2e/output/` (ignored by git).

## Backend tests (`tests/backend/`)

Plain Python `unittest` tests that call the backend modules directly, in temporary folders:

| Area | Checks |
|---|---|
| Project files | save/load round-trip, empty files, side files can't escape the project folder |
| Figures | import into `figures/` with unique names, re-importing, loading as data URIs, saving pasted images, re-copying linked figures whose original changed |
| PDF | the image-based PDF fallback produces one page per slide |
| Fonts | style names, licences of built-in fonts, restricted fonts are not embeddable, project fonts, system font list |
| User settings | recent projects (missing ones dropped), inspector settings — in a temporary config folder, never your real one |
| Snap environment | variables leaked by snap terminals are removed, normal environments untouched |
| Desktop | the clipboard image as a PNG data URI, copied image files as paths, text, which navigations would leave the app, the fallback without GTK, dropped file paths taken once and forgotten when old |
| Updates | version comparison, newer / same / older release, a skipped version, the check turned off (no request), offline |
| Beamer import | a small talk using each feature (`fixtures/beamer/`): size, metadata, sections and section slides, master with title bar and page number, formatting, math and notes, overlays as steps, alternating images, nested columns, boxes, tables, citations, bibliography, macros; from a `.zip` (and a zip entry can't escape), errors |
| Slidev import | a small deck (`fixtures/slidev/`): included pages, hidden slides, separators, KaTeX macros, cover background, title and notes, MDC spans, grids and two-cols as columns, tables, clicks as steps (also in a grid), absolute boxes and arrows placed exactly, from a `.zip` |
| PowerPoint import | a deck built by `pptx_fixture.py` (python-pptx): size and metadata, layouts as masters with their shapes, background, sections, notes, bullets/numbering/formatting/links, shapes, lines, tables, groups, pictures, click animations as steps |
| PDF import | a PDF built by `pdf_fixture.py` (PyMuPDF; skipped without it): text runs, colours, sizes, shapes, ellipse, line, math and dense drawings as pictures, the master with logo and page numbers, overlay pages merged into steps, the other two modes |
| Extras | the PDF component download: a wrong file is refused (nothing installed), a pinned wheel per system matching `uv.lock` |
| Tables (CSV) | delimiters and quoting, reading, linking into `data/`, refreshing a changed original |
| Presenter view | the audience window: which screen it goes to, full screen or not, messages both ways, closing (pywebview faked) |

Tests that need something the machine may not have (a TrueType font, the downloaded built-in fonts) are skipped rather than failed.

## What is not covered

- The **real desktop window** (pywebview + WebKitGTK): the end-to-end tests use Chrome with the same page. GTK-specific behaviour (native dialogs, the snap environment fix in practice, the real clipboard and drag and drop) is checked by hand.
- **Vector PDF export** end to end (it needs a headless Chrome writing a file): its HTML input is covered by the suites; the PDF step was checked manually.
