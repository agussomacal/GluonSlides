# Slide layouts

A **layout** is a named set of **slots** — rectangles on the slide — that place a slide's objects for you. A slide that uses a layout doesn't need positions for its objects: each object without an `x` / `y` of its own goes, in order, into the next slot that takes it. An object with an `x` / `y` written is **free**: it stays where it was put, by hand.

This note is the design and the reference. The code is in `core/layouts.js` (reading layouts, placing objects) and `editor/layoutEditing.js` (the panels, dragging, the slots on the canvas); the tests in `tests/e2e/suites/layouts.mjs`.

## In short

```gl
.project {Deck}

.slide {Results} id:10 layout:text-figure split:40
.element.text id:11
	Results
.element.text id:12
	Adam converges faster than SGD on every run.
.element.figure id:13 filePath:figures/loss.png
.element.text id:14 x:1500 y:1000 width:300 height:50
	Data: run 42
```

- `layout:text-figure` — the slide uses the layout *Text, figure on the right*.
- `split:40` — this slide's text column is 40% of the slide wide (the layout's default is 45).
- The first text goes in the `title` slot, the second in the `text` slot, the figure in the `figure` slot: they take the first slot that accepts them and still has room, in the order they are written.
- The last text has its `x` / `y`: it is free, placed by hand.

Positions are computed when the slide is drawn (in the editor, while presenting, in the exported HTML) and are **not saved**: change the layout, or its split, and everything moves with it.

## The layouts that come with the app

Each has a `title` slot first (a text, at the top).

| Name | What it is | Slots (in order) | Parameters |
|---|---|---|---|
| `title` | Title slide | `title`, `subtitle` | |
| `section` | Section | `title` | |
| `title-content` | Title and content | `title`, `body` (anything, stacked) | |
| `text-figure` | Text, figure on the right | `title`, `text`, `figure` | `split:45` (text width, %), `gap:3` |
| `figure-text` | Figure on the left, text | `title`, `figure`, `text` | `split:55` (figure width, %), `gap:3` |
| `two-columns` | Two columns | `title`, `left` (at most 2), `right` | `split:50`, `gap:3` |
| `figure` | One big figure | `title`, `figure`, `caption` | `caption:12` (caption height, %) |
| `two-figures` | Two figures side by side | `title`, `figures` (in a row), `caption` | `caption:10` |
| `grid` | A grid of figures | `title`, `figures` (a grid), `notes` | |
| `comparison` | Comparison: two columns, text over figure | `title`, `left-text`, `right-text`, `left-figure`, `right-figure` | `split:50`, `gap:3` |

## Writing a layout

Layouts are written in `layouts.gl` in the project folder (imported with `.import {layouts.gl}`), or in the project file itself. One with the name of a built-in layout replaces it in that project.

```
.layout {quote} label:"A big quote" margin:10
	.slot {quote} x:"=margin" y:30 width:"=100 - 2*margin" height:40 accepts:text fill:fit
	.slot {who} x:"=margin" y:75 width:"=100 - 2*margin" height:10 accepts:text fill:fit
```

**`.layout {name}`** — its name (what slides write in `layout:`), a `label` (shown in the app) and its **parameters** with their default values (`margin:10`). A slide can change them (`layout:quote margin:20`).

**`.slot {name}`** — one per line, indented, in the order they are filled:

| Parameter | Values | Meaning |
|---|---|---|
| `x`, `y`, `width`, `height` | percent of the slide, or a formula of the layout's parameters (`"=5 + split + gap"`) | the slot's box |
| `accepts` | a list: `text`, `media`, `figure`, `plot`, `table`, `input`, `any`, or element types (`shape`, `columns`…) | what goes in it. `text`: texts and columns; `media`: figures, plots, tables, shapes, paths, groups, macros; `input`: sliders, choices, boxes, colour keys |
| `fill` | `fit` / `stack` / `row` / `grid` | `fit`: one object, filling it; `stack`: one under the other; `row`: side by side; `grid`: rows and columns |
| `max` | a number | at most this many objects (then the next slot that takes them) |

How a slot is filled:

- A **text** takes the slot's width; in a `stack`, as much height as its words need, all of them shrunk together if they don't fit.
- A **figure** (and plots, shapes, groups…) keeps its proportions: as big as fits, centred. Its proportions are kept as `ratio:` on its line.
- A **table** fills its share like a text.

## Which object goes where

Objects are placed in the order they are written in the slide (the order of the layers: *Bring forward* / *Send backward* change it too). Each object without `x` / `y`:

1. goes to the slot it names, if it has `slot:name` (set when it is dropped on a slot, or chosen in its panel);
2. otherwise to the first slot that accepts it and has room;
3. when every slot that accepts it is full, to the last of them (they share it).

An object that no slot accepts isn't placed by the layout; it keeps the position it has.

## In the editor

**Choosing a layout.** With nothing selected, the slide's panel has **Layout**: *None (everything placed by hand)* or one of the layouts — those its master offers first. Below it, the layout's parameters for this slide (e.g. *Column split*); empty means the layout's own value. Choosing a layout for a slide that had none puts its objects in it; choosing *None* keeps every object where it is, free.

**New slides** get the layout of the slide they follow (after a title or section slide: *Title and content*). Empty slots are drawn faintly on the canvas, with buttons — **＋ Text**, **＋ Figure**… — that add an object into that slot.

**Adding objects.** On a slide with a layout, a new object goes into the layout: after the selected object, or in the slot where it was dropped (a pasted or dropped picture).

**Moving objects** (*option b*):

- While an object of the layout is dragged, the layout's slots appear as dashed boxes, the one under it highlighted.
- **Dropped on a slot**: it goes there, before the object it was dropped above (or to the left of). It stays in the layout.
- **Dropped outside every slot**: it becomes **free** — placed by hand, where it was dropped. A note says so, with **Back to the layout**.
- **Alt held** while dragging: never freed; dropped outside the slots, it goes back to its place.
- **Resized**, **moved with the arrow keys**, or its **X / Y typed** in the panel: freed, with the same note.

**An object's panel** says where it is: *In the layout: slot* with the slot it is in (or *Next free slot*) and **Free it**; or *Free (placed by hand)* with **Back to the layout**.

**Masters** say which layouts their slides are offered first: editing a master, its panel has **Layouts it offers** (none ticked: all of them).

## In the `.gl` file

| Where | Parameter | Meaning |
|---|---|---|
| `.slide` | `layout:name` | the slide's layout |
| `.slide` | the layout's parameters (`split:40`) | this slide's values |
| `.master` | `layouts:a,b,c` | the layouts its slides are offered first |
| `.element.*` | `slot:name` | the slot it goes in (otherwise the next that takes it) |
| `.element.*` | `ratio:1.5` | a figure's proportions (width ÷ height), kept when it is laid out |
| `.element.*` | no `x` / `y` | on a slide with a layout: placed by the layout |

An element of a laid-out slide is written **without** `x`, `y`, `width` and `height`; a free one with them. A formula on `x` (`x:"=100 + 10*mu"`) is applied after the layout, so it still wins.

## Why this design

- **Positions are computed, not stored**, so changing a layout's proportions (or a slide's `split`) re-lays out every slide using it, and the `.gl` file stays short and readable — as a document is, not a drawing.
- **Free objects are the escape hatch.** Anything can still be placed by hand; it is one drag away, and one click back. Nothing is locked.
- **Option b for dragging** — drop on a slot to move it, outside to free it — follows what the hand does: a drag to a slot is a reorder; a drag to an empty spot means "here". The slots shown while dragging and the note after freeing say what is happening, and Alt gives a drag that never frees.
- **Layouts are files** (`layouts.gl`), like macros: they can be shared between projects, and a master can restrict a talk to its own layouts.
