// ============================================================
// editor/addHere.js — Right-click on the canvas → ＋ Add here (first on
// an empty part; on an object, after the object's own entries): the
// toolbar's kinds (Text, Shapes, Plots…), then what each holds (← back to
// the kinds), or 🔍 Search… (the Ctrl+K box, only what can be added). The
// object goes where the right-click was: its top-left corner there, hung
// from the glue there if there is one (editor/editor.js addElement at).
// Lines and curves are drawn: their tool starts.
// ============================================================

import { addElement, canvasPoint } from './editor.js';
import { toolbarEntries } from './toolbar.js';
import { addCanvasMenuItems, openMenu } from './inspector/contextMenu.js';
import { openPalette } from '../ui/palette.js';

/** The toolbar's entries by kind, in its order: [{ id, label, icon, entries }]. */
function kinds() {
    const out = [];
    for (const e of toolbarEntries()) {
        let k = out.find(x => x.id === e.category);
        if (!k) out.push(k = { id: e.category, label: e.categoryLabel, icon: e.categoryIcon || e.icon, entries: [] });
        k.entries.push(e);
    }
    return out;
}

const add = (e, point) => addElement(e.type, e.variant, { at: point });

/** The menu at screen point `at`: the kinds (one entry: added directly), Search. */
function showKinds(at, point) {
    const entries = [{ heading: 'Add here' }];
    for (const k of kinds()) {
        if (k.entries.length === 1 && k.id !== 'macros') {
            const e = k.entries[0];
            entries.push({ icon: e.icon, label: e.label, run: () => add(e, point) });
        } else {
            entries.push({ icon: k.icon, label: `${k.label} ▸`, run: () => showKind(at, point, k.id) });
        }
    }
    entries.push('-', { icon: '🔍', label: 'Search… (what to add)', run: () => searchHere(point) });
    openMenu(at, entries);
}

/** One kind's entries, ← back to the kinds. */
function showKind(at, point, id) {
    const k = kinds().find(x => x.id === id);
    if (!k) return;
    const entries = [
        { icon: '←', label: 'Back', run: () => showKinds(at, point) },
        { heading: k.label },
        ...k.entries.map(e => ({ icon: e.icon, label: e.label, run: () => add(e, point) })),
    ];
    openMenu(at, entries, { scroll: entries.length > 12 });
}

/** The Ctrl+K box with only what can be added; the one chosen goes at `point`. */
function searchHere(point) {
    openPalette('', {
        only: (entry) => Boolean(entry.add),
        pick: (entry) => addElement(entry.add.type, entry.add.variant, { at: point }),
        placeholder: 'Add here: a table, a plot, a slider…',
    });
}

/** The entry for a right-click on the canvas (`onObject`: on an object, or on an empty part), else []. */
function entryFor({ event, at }, onObject) {
    if (!event || !event.target.closest || !event.target.closest('#slide-canvas')) return [];
    if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return [];
    if (Boolean(event.target.closest('[data-element-id]')) !== onObject) return [];
    const point = canvasPoint(event.clientX, event.clientY);
    const item = { icon: '＋', label: 'Add here ▸', run: () => showKinds(at, point) };
    return onObject ? ['-', item] : [item, '-'];
}

// an empty part of the canvas: first; on an object: after its own entries
addCanvasMenuItems((ctx) => entryFor(ctx, false), { first: true });
addCanvasMenuItems((ctx) => entryFor(ctx, true), { last: true }); // before Select (editor/pickUnder.js, loaded after)
