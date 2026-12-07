// ============================================================
// editor/pickUnder.js — Reaching an object under others.
//
//   right-click   the menu ends with "Select": every object under the
//                 pointer, the top one first (by name, or its kind and
//                 its first words); the one chosen is selected. More
//                 than three: "Select among N overlapping objects ▸",
//                 their list in a scrolled menu
//   Tab           an object selected: the next one in drawing order (the
//                 one drawn over it), Shift+Tab the previous; around the
//                 end to the start. Objects completely hidden by others
//                 too. Not while typing (a table's Tab is its own)
//
// Among the objects being edited: the slide's or page's, or a group's
// when one is entered (editor/groupOps.js).
// ============================================================

import { ElementRegistry } from '../core/registry.js';
import { renderEditor, activeContainer } from './editor.js';
import { pageHook } from './docEditor.js';
import { addCanvasMenuItems, openMenu } from './inspector/contextMenu.js';
import { activeElements, currentSlide, getSelectedElementIndices, setSelectedElementIndices } from '../editor-core/session.js';

const LABEL_LENGTH = 34;

/** What an object is called in the menu: its name, else its kind and first words. */
export function objectLabel(el) {
    if (el.name) return el.name;
    const def = ElementRegistry.get(el.type);
    const kind = def && typeof def.typeLabel === 'function' ? def.typeLabel(el)
        : def && def.label ? def.label.replace(/^Add\s+/i, '') : el.type;
    const words = typeof el.content === 'string'
        ? el.content.replace(/\$[^$]*\$/g, '…').replace(/\\[a-zA-Z]+|[#*_`>{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim()
        : '';
    if (!words) return kind;
    const short = words.length > LABEL_LENGTH ? `${words.slice(0, LABEL_LENGTH - 1)}…` : words;
    return `${kind}: ${short}`;
}

/** The objects being edited under the screen point (x, y), the top one first: [{ el, index }]. */
export function objectsAt(x, y) {
    const container = activeContainer();
    const elements = activeElements();
    const seen = new Set();
    const out = [];
    for (const node of document.elementsFromPoint(x, y)) {
        const item = node.closest('.canvas-element[data-element-id]');
        if (!item || item.parentElement !== container || seen.has(item)) continue;
        seen.add(item);
        const index = elements.findIndex(e => String(e.id) === item.dataset.elementId);
        if (index >= 0) out.push({ el: elements[index], index });
    }
    return out;
}

/** Selects the object at `index` among those being edited, and shows it (a long page scrolls to it). */
export function selectObject(index) {
    const el = activeElements()[index];
    if (!el) return;
    setSelectedElementIndices([index], index);
    renderEditor();
    pageHook('selectionChanged');
    const node = activeContainer().querySelector(`:scope > [data-element-id="${CSS.escape(String(el.id))}"]`);
    if (node && node.scrollIntoView) node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** The next (delta 1) or previous (-1) object in drawing order after the selection, selected. False if nothing to move to. */
export function cycleSelection(delta) {
    const n = activeElements().length;
    const selected = getSelectedElementIndices();
    if (!n || !selected.length) return false;
    const from = delta > 0 ? Math.max(...selected) : Math.min(...selected);
    selectObject(((from + delta) % n + n) % n);
    return true;
}

// right-click: the objects under the pointer, when there is more than one, at the end of the menu;
// more than three: one entry opening their list (scrolled)
const LIST_INLINE = 3;
addCanvasMenuItems(({ event, at }) => {
    if (!event || !event.target.closest || !event.target.closest('#slide-canvas')) return [];
    if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return []; // a menu opened without a pointer
    const under = objectsAt(event.clientX, event.clientY);
    if (under.length < 2) return [];
    const selected = new Set(getSelectedElementIndices());
    const items = under.map(({ el, index }, i) => ({
        icon: selected.has(index) ? '✓' : (i === 0 ? '▣' : '▢'),
        label: objectLabel(el),
        title: i === 0 ? 'On top' : `Under ${i} other${i > 1 ? 's' : ''}`,
        current: selected.has(index),
        run: () => selectObject(index),
    }));
    if (under.length <= LIST_INLINE) return ['-', { heading: 'Select' }, ...items];
    return ['-', {
        icon: '⧉', label: `Select among ${under.length} overlapping objects ▸`,
        run: () => openMenu(at, [{ heading: `${under.length} objects here, the top one first` }, ...items], { scroll: true }),
    }];
}, { last: true });

const isTyping = (node) => node && (node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName));

// Tab / Shift+Tab: the next / previous object (the focus on the page or the canvas, not in a panel or a dialog)
window.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const focus = document.activeElement;
    if (isTyping(focus)) return;
    if (focus && focus !== document.body && !focus.closest('#slide-canvas')) return; // moving between buttons
    if (document.querySelector('.modal-backdrop.show, .modal.show, #palette.show, .present-frame') || !currentSlide()) return; // a dialog open
    if (!document.getElementById('slide-canvas') || !document.getElementById('slide-canvas').offsetParent) return; // the editor not shown
    if (cycleSelection(e.shiftKey ? -1 : 1)) e.preventDefault();
});
