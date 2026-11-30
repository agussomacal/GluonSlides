// ============================================================
// editor/layoutEditing.js — Moving elements of a slide with a layout
// (core/layouts.js, docs/layouts.md):
//   - while one is dragged, the layout's slots show as dashed boxes, the
//     one under it highlighted;
//   - dropped on a slot: it goes there (before the element of that slot
//     it was dropped above / to the left of);
//   - dropped outside every slot: it becomes free (placed by hand, its
//     x / y written), and a note offers "Back to the layout";
//   - Alt held: never freed (it goes back to its slot);
//   - resized (or nudged with the arrow keys): freed, with the same note.
// ============================================================

import { state, currentSlide, markDirty } from '../core/state.js';
import { escapeHtml } from '../core/render.js';
import { getLayout, paramsFor, slotBox, slotAt, assign, accepts, allLayouts, layoutsFor, canBeLaidOut } from '../core/layouts.js';
import { isEditingGroup } from './groupOps.js';

let altHeld = false;
window.addEventListener('keydown', (e) => { if (e.key === 'Alt') altHeld = true; }, true);
window.addEventListener('keyup', (e) => { if (e.key === 'Alt') altHeld = false; }, true);
window.addEventListener('blur', () => { altHeld = false; });

const centre = (el) => ({ x: Number(el.x) + Number(el.width) / 2, y: Number(el.y) + Number(el.height) / 2 });

/** The slide being edited, if its elements can be laid out (not a master, not inside a group). */
function laidSlide() {
    const slide = currentSlide();
    if (!slide || !slide.layout || state.editingMasterIndex !== null || isEditingGroup()) return null;
    return getLayout(slide.layout) ? slide : null;
}

// ---------- the slots shown while dragging ----------

/** Shows the layout's slots on the canvas, the one under `el` highlighted (while it is dragged). */
export function showSlots(el) {
    const slide = laidSlide();
    const canvas = document.getElementById('slide-canvas');
    if (!slide || !el || !el.inLayout || !canvas) return;
    const layout = getLayout(slide.layout);
    const params = paramsFor(slide, layout);
    const c = centre(el);
    const under = slotAt(slide, c.x, c.y);
    let layer = canvas.querySelector(':scope > .layout-slots');
    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'layout-slots';
        canvas.appendChild(layer);
    }
    layer.innerHTML = layout.slots.map(slot => {
        const b = slotBox(slot, params);
        const on = under && under.slot.name === slot.name;
        return `<div class="layout-slot${on ? ' on' : ''}" style="left:${b.x}px; top:${b.y}px; width:${b.width}px; height:${b.height}px;"><span>${escapeHtml(slot.name)}</span></div>`;
    }).join('') + (under ? '' : `<div class="layout-free-hint">${altHeld ? 'Alt: back to its slot' : 'Drop outside the slots: placed by hand (free)'}</div>`);
}

export function hideSlots() {
    document.querySelectorAll('#slide-canvas > .layout-slots').forEach(n => n.remove());
}

// ---------- after a drag ----------

/** Moves `el` to just before the element of slot `slotName` it was dropped above (or left of), or last. */
function reorderInto(slide, el, slotName) {
    const layout = getLayout(slide.layout);
    const groups = assign(slide, layout);
    const group = groups.find(g => g.slot.name === slotName);
    const row = group && (group.slot.fill === 'row' || group.slot.fill === 'grid');
    const c = centre(el);
    const others = group ? group.els.filter(x => x !== el) : [];
    const before = others.find(o => (row ? centre(o).x > c.x : centre(o).y > c.y));
    const list = slide.elements;
    list.splice(list.indexOf(el), 1);
    if (before) list.splice(list.indexOf(before), 0, el);
    else if (others.length) list.splice(list.indexOf(others[others.length - 1]) + 1, 0, el);
    else list.push(el);
}

/**
 * After a drag or a resize of laid-out elements: into the slot they were
 * dropped on, freed when dropped outside (or resized), back with Alt.
 * Returns true if something was laid out or freed.
 */
export function finishLayoutDrag(els, { resized = false } = {}) {
    hideSlots();
    const slide = laidSlide();
    if (!slide) return false;
    const laid = (els || []).filter(el => el && el.inLayout);
    if (!laid.length) return false;
    const freed = [];
    laid.forEach(el => {
        if (resized) { freeElement(el); freed.push(el); return; }
        const c = centre(el);
        const under = slotAt(slide, c.x, c.y);
        if (under) {
            el.slot = under.slot.name;
            reorderInto(slide, el, under.slot.name);
        } else if (!altHeld) {
            freeElement(el);
            freed.push(el);
        }
    });
    if (freed.length) noteFreed(freed, resized ? 'Resized by hand' : 'Dropped outside the slots');
    markDirty();
    return true;
}

/** An element out of its layout: placed by hand, where it is now. */
export function freeElement(el) {
    el.inLayout = false;
    delete el.slot;
    delete el.ratio;
}

/** Back into the layout (in the slot it names, or the next one that takes it). */
export function backToLayout(el) {
    el.inLayout = true;
}

// ---------- the note after freeing ----------

let noteTimer = null;
/** Frees these laid-out elements (moved by hand some other way), with the note. */
export function freeByHand(els, why) {
    if (!els.length || !laidSlide()) return;
    els.forEach(freeElement);
    noteFreed(els, why);
}

function noteFreed(els, why) {
    document.querySelectorAll('.layout-note').forEach(n => n.remove());
    const note = document.createElement('div');
    note.className = 'layout-note';
    note.innerHTML = `<span>${escapeHtml(why)}: ${els.length > 1 ? `${els.length} elements are` : 'it is'} now <b>free</b> (placed by hand).</span>
        <button type="button" data-layout-back>Back to the layout</button>`;
    document.body.appendChild(note);
    note.querySelector('[data-layout-back]').addEventListener('click', () => {
        els.forEach(backToLayout);
        note.remove();
        markDirty();
        import('./editor.js').then(m => m.renderEditor());
    });
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => note.remove(), 8000);
}

// ---------- the panels ----------

const LABELS = { split: 'Column split (% of the slide)', gap: 'Gap (%)', caption: 'Caption height (%)' };
const paramLabel = (k) => LABELS[k] || k;

/** The slide's panel: its layout (the master's offered ones first) and the layout's parameters for this slide. */
export function slideLayoutField(slide, masterName) {
    if (state.editingMasterIndex !== null) return '';
    const { offered, others } = layoutsFor(masterName);
    const opt = (l) => `<option value="${escapeHtml(l.name)}" ${l.name === slide.layout ? 'selected' : ''}>${escapeHtml(l.label || l.name)}</option>`;
    const options = `<option value="" ${slide.layout ? '' : 'selected'}>None (everything placed by hand)</option>`
        + (others.length
            ? `<optgroup label="This master's layouts">${offered.map(opt).join('')}</optgroup><optgroup label="Other layouts">${others.map(opt).join('')}</optgroup>`
            : offered.map(opt).join(''))
        + (slide.layout && !getLayout(slide.layout) ? `<option value="${escapeHtml(slide.layout)}" selected>${escapeHtml(slide.layout)} (unknown)</option>` : '');
    const layout = slide.layout ? getLayout(slide.layout) : null;
    let extra = '';
    if (layout) {
        const params = paramsFor(slide, layout);
        extra += Object.keys(layout.params || {}).filter(k => Number.isFinite(Number(layout.params[k]))).map(k => `
            <div class="prop-group">
                <label title="This slide's value (the layout's: ${escapeHtml(String(layout.params[k]))}); empty: the layout's">${escapeHtml(paramLabel(k))}</label>
                <input type="number" class="prop-control" step="1" data-layout-param="${escapeHtml(k)}"
                       value="${slide.layoutParams && slide.layoutParams[k] !== undefined ? escapeHtml(String(params[k])) : ''}" placeholder="${escapeHtml(String(layout.params[k]))}">
            </div>`).join('');
        const free = (slide.elements || []).filter(el => !el.inLayout && canBeLaidOut(el)).length;
        const laid = (slide.elements || []).filter(el => el.inLayout).length;
        extra += `<p class="prop-hint">Objects without a position of their own are placed by the layout, in order (${laid} now). Dragged onto another slot: they move there; dropped outside the slots or resized: they become free (placed by hand). Hold <strong>Alt</strong> while dragging to never free one.</p>`;
        if (free) extra += `<button class="btn btn-secondary" data-layout-op="all-in" style="width: 100%;">⇩ Put the ${free} free object${free === 1 ? '' : 's'} in the layout</button>`;
    }
    return `
        <div class="prop-group">
            <label for="slide-layout" title="A layout places the slide's objects in its slots: no positions to set by hand">Layout</label>
            <select id="slide-layout" class="prop-control" data-layout-op="layout">${options}</select>
        </div>${extra}`;
}

/** A master's panel: the layouts its slides are offered first. */
export function masterLayoutsField(master) {
    const chosen = String(master.layouts || '').split(',').map(s => s.trim()).filter(Boolean);
    return `
        <div class="prop-group">
            <label title="New slides using this master are offered these layouts first (none ticked: all of them)">Layouts it offers</label>
            <div class="layout-choices">${allLayouts().map(l => `
                <label class="prop-check"><input type="checkbox" data-master-layout="${escapeHtml(l.name)}" ${chosen.includes(l.name) ? 'checked' : ''}> ${escapeHtml(l.label || l.name)}</label>`).join('')}
            </div>
        </div>`;
}

/** An element's panel: in the layout (which slot), or free. */
export function elementLayoutField(el) {
    const slide = laidSlide();
    if (!slide || !canBeLaidOut(el)) return '';
    const layout = getLayout(slide.layout);
    if (!el.inLayout) {
        return `
        <div class="prop-group layout-status">
            <label>Layout</label>
            <div class="prop-inline"><span class="layout-free">Free (placed by hand)</span>
                <button class="btn btn-secondary" data-layout-op="back" title="Placed by the layout again (its x / y are no longer written)">Back to the layout</button></div>
        </div>`;
    }
    const group = assign(slide, layout).find(g => g.els.includes(el));
    const slots = layout.slots.filter(s => accepts(s, el));
    const options = `<option value="" ${el.slot ? '' : 'selected'}>Next free slot${group && !el.slot ? ` (${escapeHtml(group.slot.name)})` : ''}</option>`
        + slots.map(s => `<option value="${escapeHtml(s.name)}" ${el.slot === s.name ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');
    return `
        <div class="prop-group layout-status">
            <label title="Placed by the slide's layout (${escapeHtml(layout.label || layout.name)}): its position isn't written">In the layout: slot</label>
            <div class="prop-inline">
                <select class="prop-control" data-layout-op="slot">${options}</select>
                <button class="btn btn-secondary" data-layout-op="free" title="Placed by hand from now on, where it is">Free it</button>
            </div>
        </div>`;
}

/** The panel's layout controls (change and click); true if handled. */
export function onLayoutPanel(e, el) {
    const t = e.target;
    const slide = currentSlide();
    if (!slide) return false;
    const op = t.closest && t.closest('[data-layout-op]') ? t.closest('[data-layout-op]').dataset.layoutOp : null;
    if (e.type === 'change' && t.dataset.layoutParam) {
        const k = t.dataset.layoutParam;
        slide.layoutParams = { ...(slide.layoutParams || {}) };
        if (t.value === '' || !Number.isFinite(Number(t.value))) delete slide.layoutParams[k];
        else slide.layoutParams[k] = Number(t.value);
        if (!Object.keys(slide.layoutParams).length) delete slide.layoutParams;
        return true;
    }
    if (e.type === 'change' && t.dataset.masterLayout !== undefined) {
        const master = state.masters[state.editingMasterIndex];
        if (!master) return false;
        const names = [...document.querySelectorAll('[data-master-layout]')].filter(c => c.checked).map(c => c.dataset.masterLayout);
        if (names.length) master.layouts = names.join(',');
        else delete master.layouts;
        return true;
    }
    if (e.type === 'change' && op === 'layout') {
        const had = slide.layout;
        if (t.value) slide.layout = t.value; else delete slide.layout;
        if (slide.layoutParams && had !== slide.layout) delete slide.layoutParams;
        if (!slide.layout) (slide.elements || []).forEach(x => { if (x.inLayout) freeElement(x); });
        else if (!had && !(slide.elements || []).some(x => x.inLayout)) {
            // a slide that had no layout: its objects go in it (each can be freed again; Undo takes it all back)
            const els = (slide.elements || []).filter(canBeLaidOut);
            els.forEach(backToLayout);
        }
        return true;
    }
    if (e.type === 'change' && op === 'slot' && el) {
        if (t.value) el.slot = t.value; else delete el.slot;
        return true;
    }
    if (e.type === 'click' && op === 'free' && el) { freeElement(el); return true; }
    if (e.type === 'click' && op === 'back' && el) { backToLayout(el); return true; }
    if (e.type === 'click' && op === 'all-in') {
        (slide.elements || []).filter(x => !x.inLayout && canBeLaidOut(x)).forEach(backToLayout);
        return true;
    }
    return false;
}

/** A new slide after `prev`: the same layout as it (a title slide is followed by title and content). */
export function layoutForNewSlide(prev) {
    if (!prev || !prev.layout) return null;
    if (prev.layout === 'title' || prev.layout === 'section') return getLayout('title-content') ? 'title-content' : null;
    return prev.layout;
}

// ---------- empty slots on the canvas ----------

const ADD_FOR = { text: ['text', 'Text'], media: ['figure', 'Figure'], figure: ['figure', 'Figure'], plot: ['plot', 'Plot'], table: ['table', 'Table'], any: ['text', 'Text'] };

/** The slots nothing fills yet, faint, each with a button adding what it takes (only while editing). */
export function showEmptySlots(canvas) {
    const slide = laidSlide();
    if (!slide || !canvas) return;
    const layout = getLayout(slide.layout);
    const params = paramsFor(slide, layout);
    const empty = assign(slide, layout).filter(g => !g.els.length);
    if (!empty.length) return;
    const layer = document.createElement('div');
    layer.className = 'layout-empty-slots';
    layer.innerHTML = empty.map(({ slot }) => {
        const b = slotBox(slot, params);
        const adds = [...new Set(slot.accepts.map(a => ADD_FOR[a]).filter(Boolean).map(a => a.join('|')))].map(a => a.split('|'));
        return `<div class="layout-empty" style="left:${b.x}px; top:${b.y}px; width:${b.width}px; height:${b.height}px;">
            <span class="layout-empty-name">${escapeHtml(slot.name)}</span>
            <span class="layout-empty-adds">${adds.map(([type, label]) => `<button type="button" data-slot-add="${type}" data-slot="${escapeHtml(slot.name)}" title="Add a ${label.toLowerCase()} in this slot">＋ ${label}</button>`).join('')}</span>
        </div>`;
    }).join('');
    canvas.insertBefore(layer, canvas.firstChild);
    layer.addEventListener('mousedown', (e) => { if (e.target.closest('[data-slot-add]')) e.stopPropagation(); });
    layer.addEventListener('click', (e) => {
        const b = e.target.closest('[data-slot-add]');
        if (!b) return;
        e.stopPropagation();
        import('./editor.js').then(m => m.insertElement(b.dataset.slotAdd, { slot: b.dataset.slot }));
    });
}
