// ============================================================
// editor/navigate.js — Shows a place of the project: an element (by id,
// wherever it is: a page, inside a group, or another place the document
// type has: a slides deck's masters) or a page, selecting it and
// flashing it on the canvas. Used by find (ui/find.js) and go to a
// variable's definition (ui/goToVariable.js). The places are the type's
// (editor/docEditor.js places()), by default its pages.
// ============================================================

import { state, findElementPath } from '../core/state.js';
import { renderEditor } from './editor.js';
import { pageHook } from './docEditor.js';
import { session, setEditingGroup, setSelectedElementIndices } from '../editor-core/session.js';

function flash(id) {
    requestAnimationFrame(() => {
        const node = document.querySelector(`#slide-canvas [data-element-id="${CSS.escape(String(id))}"]`);
        if (!node) return;
        node.classList.remove('find-flash');
        void node.offsetWidth;
        node.classList.add('find-flash');
        setTimeout(() => node.classList.remove('find-flash'), 1400);
    });
}

/** Where things can be: the type's places, else the pages. */
function places() {
    const own = pageHook('places');
    if (Array.isArray(own) && own.length) return own;
    return [{
        pages: state.slides || [],
        open: (i) => { pageHook('escape'); if (session.currentSlideIndex !== i) pageHook('goToPage', i); },
    }];
}

/** Shows element `id`: its page (or other place), the group it is in, selected. True if found. */
export function revealElement(id) {
    let hit = null;
    for (const place of places()) {
        for (let i = 0; i < place.pages.length && !hit; i++) {
            const path = findElementPath(place.pages[i], id);
            if (path) hit = { place, index: i, path };
        }
        if (hit) break;
    }
    if (!hit) return false;
    setEditingGroup(null);
    hit.place.open(hit.index);
    // inside a group: enter it, then select the element there
    const group = hit.path.length ? hit.path[hit.path.length - 1] : null;
    setEditingGroup(group ? group.id : null);
    const container = group ? group.children : hit.place.pages[hit.index].elements;
    const idx = container.findIndex(e => e.id === id);
    setSelectedElementIndices(idx >= 0 ? [idx] : [], idx >= 0 ? idx : null);
    renderEditor();
    flash(id);
    return true;
}

/** Shows page `id` (or another place's, a master's), nothing selected. */
export function revealSlide(id) {
    for (const place of places()) {
        const i = place.pages.findIndex(s => s.id === id);
        if (i < 0) continue;
        setEditingGroup(null);
        place.open(i);
        setSelectedElementIndices([], null);
        renderEditor();
        return true;
    }
    return false;
}
