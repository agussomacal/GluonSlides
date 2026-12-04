// ============================================================
// types/slides/editor/pages.js — Copying and pasting slides (the
// editor's Ctrl+C / X / V with no object selected: editor/clipboard.js
// asks the type through copyPages / pastePages). Not while a master is
// being edited. Pasted slides go after the current one, with new ids
// (their objects too, connectors and glues following the copies).
// ============================================================

import { state, allocateSlideId, reassignIdsDeep } from '../../../core/state.js';
import { remapConnectors } from '../../../core/connectors.js';
import { remapGlueRefs } from '../../../editor/pasteIds.js';
import { session, getSelectedSlideIndices, setSelectedSlideIndices, setSelectedElementIndices } from '../../../editor-core/session.js';

const onMaster = () => session.editingMasterIndex !== null;

/** The selected slides, copied: { items, noun } (null: none, or a master is being edited). */
export function copyPages() {
    if (onMaster()) return null;
    const items = getSelectedSlideIndices().map(i => state.slides[i]).filter(Boolean).map(s => JSON.parse(JSON.stringify(s)));
    return items.length ? { items, noun: 'slide' } : null;
}

/** Pastes slides `copies` after the current one; `otherProject`: their titles kept. Returns how many. */
export function pastePages(copies, { otherProject = false } = {}) {
    if (onMaster() || !copies.length) return 0;
    const insertAfter = Math.max(0, Math.min(session.currentSlideIndex, state.slides.length - 1));
    const pasted = [];
    copies.forEach((slide, offset) => {
        slide.id = allocateSlideId();
        if (!otherProject) slide.title = `${slide.title || 'Slide'} (Copy)`;
        // their objects keep their ids in the copy: new ones, connectors and glues following
        const idMap = new Map();
        slide.elements = (slide.elements || []).map(el => reassignIdsDeep(el, idMap));
        remapConnectors(slide.elements, idMap, []);
        remapGlueRefs(slide.elements, idMap);
        const at = insertAfter + 1 + offset;
        state.slides.splice(at, 0, slide);
        pasted.push(at);
    });
    session.currentSlideIndex = pasted[0];
    setSelectedSlideIndices(pasted);
    setSelectedElementIndices([], null);
    return pasted.length;
}
