# Glue and layouts

A **glue** is a box, or a line, that arranges the objects hanging from it: one after the other in its direction, aligned across it, shrunk together when they don't fit. A **layout** is a named set of glues that slides use, so their objects need no positions of their own.

An object either **hangs** from a glue (its position is the glue's, and isn't written in the file) or is **free** (placed by hand, its `x` / `y` written). One drag, or one click, goes from one to the other.

The code: `core/layouts.js` (the glues, arranging, the layouts), `elements/glue/glue.js` (the glue element), `editor/layoutEditing.js` (dragging, the panels, the layout's glues on the canvas). The tests: `tests/e2e/suites/layouts.mjs`.

## In short

```
.slide {Results} id:10 layout:text-figure split:40
.element.text id:11 on:text
	Adam converges faster than SGD on every run.
.element.figure id:12 on:figure filePath:figures/loss.png
.element.text id:13 x:1500 y:1000 width:300 height:50
	Data: run 42
```

- `layout:text-figure` — the slide uses the layout *Text, figure on the right*: two glues, `text` and `figure`.
- `split:40` — on this slide, the text glue is 40% of the slide wide (the layout says 45).
- `on:text` — the text hangs from the `text` glue; the figure from the `figure` glue.
- The last text has its `x` / `y`: it is free.
- The title isn't on the slide: the **master** shows it (a text with `\slidetitle`), so slides never repeat it.

Positions are worked out when the slide is drawn (in the editor, while presenting, in the exported HTML) and are not saved: change the layout, the split, a glue's alignment, and everything follows.

## The glue

A glue is an element (`.element.glue`) like any other: on a slide, on a master, or in a layout. It is seen only while editing — a dashed teal outline with its direction's arrow and its name — never on the slides, in thumbnails or in the export.

```
.element.glue id:20 name:row x:100 y:600 width:1700 height:300 dir:right gap:40
.element.shape id:21 on:row width:400 height:200
.element.shape id:22 on:row width:200 height:200
```

| Setting | Values | Meaning |
|---|---|---|
| `dir` | **`down`** · `right` | the order objects follow: one under the other, or side by side |
| `align` | `start` · **`center`** · `end` | across: left / centre / right going down; top / middle / bottom going right |
| `pack` | **`start`** · `center` · `end` · `spread` | along: from the start, centred, at the end, or spread out over its length |
| `gap` | pixels (**24**) | between objects |
| `fit` | **`shrink`** · `fill` · `none` | shrink: too many to fit, they shrink together. fill: also grown to the glue's width (height). none: they keep their size and may overflow |
| `wrap` | **`no`** · `yes` | yes: a grid — rows and columns of equal cells |
| `accepts` | `text`, `media`, `input`, `figure`, `plot`, `table`, `any`, or element types | what new objects go to it first |

(The defaults are in bold; they aren't written.)

**A line is a glue with no thickness** (`height:0` going right, `width:0` going down). Its objects hang off it, and `align` says which side: going right, `start` hangs them below it, `end` stands them on it, `center` threads them through it; going down, `start` hangs them to its right.

```
.element.glue id:30 name:rail x:100 y:100 width:800 height:0 dir:right align:start
.element.figure id:31 on:rail filePath:figures/a.png
.element.figure id:32 on:rail filePath:figures/b.png
```

**Glues in glues.** A glue can hang from another glue: two columns side by side are a row glue with two column glues hanging from it.

```
.element.glue id:40 name:body x:96 y:227 width:1728 height:778 dir:right gap:48
.element.glue id:41 name:left on:body width:840 height:778 dir:down align:start
.element.glue id:42 name:right on:body width:840 height:778 dir:down
```

### How objects are sized

- A **text** (and columns, a table) going down takes the glue's width and as much height as its words need; going right, an equal share of the length the others leave.
- A **figure** (a plot, a shape, a group…) keeps its proportions (kept as `ratio:` on its line): its own size, smaller if it doesn't fit across (`shrink`), or as big as fits (`fill`).
- Other objects (sliders, colour keys…) keep their size.
- Too long for the glue: all shrink together (not with `fit:none`).

Objects hang in the order they are written in the slide (the layers' order: *Bring forward* / *Send backward* change it, and so does dropping one between two others).

## Layouts

A layout is a named set of glues, in **percent of the slide**; their sizes can be formulas of the layout's **parameters**, which a slide can change.

```
.layout {quote} label:"A big quote" margin:10
	.glue {quote} x:"=margin" y:30 width:"=100 - 2*margin" height:50 dir:down pack:center accepts:text
```

- `.layout {name}`: its name (what slides write in `layout:`), a `label`, `title:own` if it holds its own title (a title slide), and its parameters with their defaults (`margin:10`).
- `.glue {name}`: one per line, indented, with the glue's settings; `on:` hangs it from another glue of the layout. Its `gap` is in pixels of a 1920-wide slide.

Layouts are written in `layouts.gl` in the project folder (imported with `.import {layouts.gl}`) or in the project file. One with the name of a built-in layout replaces it in that project.

A slide uses a layout **by reference**: its glues aren't copied onto the slide, so changing the layout (or its parameters' defaults) changes every slide using it. A slide that needs something different can **make the layout its own**: the glues are copied onto it, as glue elements, and the slide no longer uses the layout.

### The layouts that come with the app

| Name | What it is | Glues | Parameters |
|---|---|---|---|
| `title` | Title slide (its own title) | `main`: centred, down | |
| `section` | Section (its own title) | `main` | |
| `title-content` | Title and content | `body`: down, left | |
| `text-figure` | Text, figure on the right | `text`, `figure` | `split:45` (text width, %), `space:3` |
| `figure-text` | Figure on the left, text | `figure`, `text` | `split:55` (figure width, %), `space:3` |
| `two-columns` | Two columns | `left`, `right` | `split:50`, `space:3` |
| `comparison` | Two columns, text over figure, centred | `left`, `right` | `split:50`, `space:3` |
| `figure` | One big figure | `figure` (fill), `caption` | `caption:12` (height, %) |
| `two-figures` | Two figures side by side | `figures` (a row, fill), `caption` (a row) | `caption:10` |
| `grid` | A grid of figures | `figures` (wrap), `notes` | |
| `rows` | Two rows of objects | `top`, `bottom` | |

Except `title` and `section`, they leave the top 21% of the slide to the master's title.

### Masters

- **The title.** The master shows the slide's title with a text holding `\slidetitle`; the title is typed in the toolbar's slide title. If a slide picks a layout and its master shows no title, the slide panel offers **＋ Put the slide title on the master** (making a master if there is none). A `title:own` layout under a master that shows a title offers **No master for this slide**.
- **Its glues.** A master can have glue elements too; its slides' objects can hang from them (`on:` names them).
- **The layouts it offers.** `.master {Default} id:40 layouts:title,text-figure,figure`: its slides see these first (the master's panel: **Layouts it offers**).

## In the editor

**Choosing a layout.** With nothing selected, the slide's panel shows a **picture of each layout** (its glues, its title band), the master's first. Choosing one for a slide that had none hangs its objects from it (each from the first glue that takes it); changing layout moves each object to the glue of the same name, else the first that takes it; **None** keeps every object where it is, free. Below: the layout's parameters for this slide (empty: the layout's), and **Make the layout this slide's own**.

**The layout's glues** are drawn faintly on the canvas; an empty one has buttons — **＋ Text**, **＋ Figure**… — adding an object hanging from it. **New slides** get the layout of the slide they follow (after a title or section slide: *Title and content*). A new object goes to the glue of the selected object (just after it), the glue it was dropped on, or the first glue that takes it.

**Your own glues**: the toolbar's **Glue** menu draws a box (a column or a row) or a line (horizontal or vertical). Its panel sets its direction, alignment, packing, gap, size and wrap.

**Dragging:**

- While an object is dragged, the glues show as dashed outlines, the one it would hang from highlighted, and a hint says what the drop will do.
- A hanging object **dropped on a glue** hangs from it, where it was dropped in the order.
- **Dropped outside every glue**: it becomes **free**, where it was dropped; a note says so, with **Hang it again**.
- A free object dropped on a glue it **wasn't already over** hangs from it. (Moved a little within a glue's area, it stays free.)
- **Alt** held: the drag doesn't change what it hangs from.
- **Resized**, **nudged with the arrow keys**, or its **X / Y typed**: freed, with the same note.

**An object's panel** says what it hangs from (**Hangs from**, a list of the glues, and **Free it**), or *Free (placed by hand)* with **Hang it from…**.

## In the `.gl` file

| Where | Parameter | Meaning |
|---|---|---|
| `.slide` | `layout:name` | the slide's layout |
| `.slide` | the layout's parameters (`split:40`) | this slide's values |
| `.master` | `layouts:a,b,c` | the layouts its slides are offered first |
| `.element.*` | `on:name` | the glue it hangs from (by name, or id); no `x`, `y`, `width`, `height` written |
| `.element.*` | `ratio:1.5` | a hanging figure's proportions (width ÷ height) |
| `.element.glue` | `dir`, `align`, `pack`, `gap`, `fit`, `wrap`, `accepts` | the glue's settings |
| layouts | `.layout {name}` with `.glue {name}` lines | a layout |

An object whose glue no longer exists becomes free, where it is. A formula on `x` (`x:"=100 + 10*mu"`) is applied after the glue, so it still wins.

## Why this design

- **One primitive.** Lines, columns, rows, grids and whole layouts are all glues; a layout is only glues saved under a name. What is learnt once works everywhere, and new arrangements need no new code.
- **Positions are computed, not stored**, so changing a layout or a glue re-arranges every slide using it, and the `.gl` file says what the slide *is* (a text, then a figure) rather than where each thing sits.
- **The title belongs to the master**, so layouts never add a second title box.
- **Free objects are the escape hatch**: anything can be placed by hand, one drag away and one click back.
- **By reference, like masters**: one change to a layout updates the whole talk; *Make it this slide's own* for the exception.
- It is TeX's idea — boxes and glue — made visible and two-dimensional.
