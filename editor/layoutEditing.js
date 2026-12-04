// ============================================================
// editor/layoutEditing.js — Hanging objects from glues, and slide
// layouts, in the editor (core/layouts.js, docs/layouts.md):
//   - while an object is dragged, the glues show as dashed outlines, the
//     one it would hang from highlighted;
//   - a hanging object dropped on a glue: it hangs there (in the order
//     of where it was dropped); dropped outside every glue: it becomes
//     free (placed by hand), and a note offers to hang it again;
//   - a free object dropped on a glue (one it wasn't already over): it
//     hangs from it;
//   - Alt held: the drag doesn't change what it hangs from;
//   - resized, nudged with the arrow keys, its X / Y typed: freed;
//   - the panels: the slide's layout (previews), its parameters, the
//     title from the master; an object's glue; a master's layouts.
// ============================================================

import { state, allocateId } from '../core/state.js';
import { escapeHtml } from '../core/render.js';
import {
    getLayout, paramsFor, layoutBox, allLayouts, layoutsFor, gluesOf, layoutGlues, masterGlues, findGlue, glueRef,
    glueAt, membersOf, glueFor, canHang, accepts, masterShowsTitle, masterOf, GLUE_DEFAULTS,
    USER_LAYOUTS, getUserLayouts, setUserLayouts, layoutOrigin,
} from '../core/layouts.js';
import { isEditingGroup } from './groupOps.js';
import { createMaster, setSlideMaster } from '../core/masters.js';
import { loadImportedLibraries, saveChangedLibraries, saveUserLayouts } from '../core/macros.js';
import { session, currentSlide, activeElements, getSelectedElementIndices, setSelectedElementIndices } from '../editor-core/session.js';
import { markDirty } from '../editor-core/saving.js';

let altHeld = false;
window.addEventListener('keydown', (e) => { if (e.key === 'Alt') altHeld = true; }, true);
window.addEventListener('keyup', (e) => { if (e.key === 'Alt') altHeld = false; }, true);
window.addEventListener('blur', () => { altHeld = false; });

const centre = (el) => ({ x: Number(el.x) + Number(el.width) / 2, y: Number(el.y) + Number(el.height) / 2 });
const rerender = () => import('./editor.js').then(m => m.renderEditor());

/** The slide (or master) being edited, if objects can hang there (not inside a group). */
function hangSlide() {
    const slide = currentSlide();
    if (!slide || isEditingGroup()) return null;
    return slide;
}

/** The slide being edited (not a master), for the slide's own panel. */
const editedSlide = () => (session.editingMasterIndex === null ? currentSlide() : null);

/** How a glue is called in lists: its name, (layout) / (master), or "glue 12". */
function glueLabel(g) {
    const name = g.name || `glue ${g.id}`;
    if (g.layout) return `${name} (layout)`;
    if ((state.masters || []).some(m => (m.elements || []).includes(g)) && session.editingMasterIndex === null) return `${name} (master)`;
    return name;
}

// ---------- the glues shown while dragging ----------

const startGlue = new Map(); // object → the glue it was over when its drag began

/** A drag begins (the mouse pressed on `el`): what each object moved hangs from, or is over. */
export function beginGlueDrag(el) {
    startGlue.clear();
    const slide = hangSlide();
    if (!slide) return;
    const glues = gluesOf(slide);
    if (!glues.length) return;
    const els = activeElements();
    const moved = getSelectedElementIndices().map(i => els[i]).filter(Boolean);
    (moved.includes(el) ? moved : [el]).forEach(m => { const c = centre(m); startGlue.set(m, m.on ? findGlue(glues, m.on) : glueAt(slide, c.x, c.y, m)); });
}

/** Shows the glues on the canvas, the one `el` would hang from highlighted (while it is dragged). */
export function showGlues(el) {
    const slide = hangSlide();
    const canvas = document.getElementById('slide-canvas');
    if (!slide || !el || !canHang(el) || !canvas) return;
    const glues = gluesOf(slide);
    if (!glues.length) return;
    const c = centre(el);
    const under = glueAt(slide, c.x, c.y, el);
    let layer = canvas.querySelector(':scope > .layout-slots');
    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'layout-slots';
        canvas.appendChild(layer);
    }
    const hint = altHeld
        ? 'Alt: it keeps hanging (or not) as it was'
        : el.on && !under ? 'Dropped here: free (placed by hand)' : !el.on && under && under !== startGlue.get(el) ? `Dropped here: it hangs from ${glueLabel(under)}` : '';
    layer.innerHTML = glues.map(g => {
        const line = Number(g.width) < 2 || Number(g.height) < 2;
        const on = under === g && !altHeld;
        return `<div class="layout-slot${on ? ' on' : ''}${line ? ' line' : ''}" style="left:${g.x}px; top:${g.y}px; width:${Math.max(2, g.width)}px; height:${Math.max(2, g.height)}px;"><span>${(g.dir || 'down') === 'right' ? '→' : '↓'} ${escapeHtml(g.name || `glue ${g.id}`)}</span></div>`;
    }).join('') + (hint ? `<div class="layout-free-hint">${escapeHtml(hint)}</div>` : '');
}

export function hideGlues() {
    document.querySelectorAll('#slide-canvas > .layout-slots').forEach(n => n.remove());
}

// ---------- after a drag ----------

/** Runs `fn` (which may reorder the slide's objects) keeping the same objects selected. */
function keepingSelection(fn) {
    const els = activeElements();
    const sel = getSelectedElementIndices().map(i => els[i]).filter(Boolean);
    const primary = els[session.selectedElementIndex];
    const out = fn();
    const now = activeElements();
    if (sel.length) {
        const idx = sel.map(x => now.indexOf(x)).filter(i => i >= 0);
        const p = primary ? now.indexOf(primary) : -1;
        setSelectedElementIndices(idx, p >= 0 ? p : (idx[0] ?? null));
    }
    return out;
}

/** Moves `el` among glue `g`'s objects to where it was dropped (before the first one after it), or last. */
function reorderInto(slide, el, g) {
    const row = (g.dir || 'down') === 'right';
    const c = centre(el);
    const others = membersOf(slide, g).filter(x => x !== el);
    const before = others.find(o => (row ? centre(o).x > c.x : centre(o).y > c.y));
    const list = slide.elements;
    list.splice(list.indexOf(el), 1);
    if (before) list.splice(list.indexOf(before), 0, el);
    else if (others.length) list.splice(list.indexOf(others[others.length - 1]) + 1, 0, el);
    else list.push(el);
}

/**
 * After a drag or a resize: a hanging object dropped on a glue hangs
 * there, outside every glue it is freed (and resized: freed); a free
 * one dropped on a glue it wasn't over hangs from it. Alt: unchanged.
 */
export function finishGlueDrag(els, opts = {}) {
    return keepingSelection(() => finishDrag(els, opts));
}

function finishDrag(els, { resized = false } = {}) {
    hideGlues();
    const starts = new Map(startGlue);
    startGlue.clear();
    const slide = hangSlide();
    if (!slide) return false;
    const glues = gluesOf(slide);
    if (!glues.length) return false;
    const freed = [];
    let changed = false;
    (els || []).filter(el => el && canHang(el)).forEach(el => {
        if (resized) {
            if (el.on) { freeElement(el); freed.push(el); changed = true; }
            return;
        }
        if (altHeld) return;
        const c = centre(el);
        const under = glueAt(slide, c.x, c.y, el);
        if (el.on) {
            if (under) { el.on = glueRef(under); reorderInto(slide, el, under); }
            else { freeElement(el); freed.push(el); }
            changed = true;
        } else if (under && under !== starts.get(el)) {
            el.on = glueRef(under);
            reorderInto(slide, el, under);
            changed = true;
        }
    });
    if (freed.length) noteFreed(freed, resized ? 'Resized by hand' : 'Dropped outside the glues');
    if (changed) markDirty();
    return changed;
}

const lastGlue = new WeakMap(); // a freed object → the glue it hung from (to hang it again)

/** An object let go of its glue: placed by hand, where it is now. */
export function freeElement(el) {
    if (el.on) lastGlue.set(el, el.on);
    delete el.on;
    delete el.ratio;
}

/** Hangs it again from the glue it hung from (or the first that takes it). */
export function hangAgain(el) {
    const slide = hangSlide();
    const prev = lastGlue.get(el);
    const g = slide && ((prev && findGlue(gluesOf(slide), prev)) || glueFor(slide, el));
    if (g) el.on = glueRef(g);
}

// ---------- the note after freeing ----------

let noteTimer = null;
/** Frees these hanging objects (moved by hand some other way), with the note. */
export function freeByHand(els, why) {
    const hanging = (els || []).filter(el => el && el.on);
    if (!hanging.length || !hangSlide()) return;
    hanging.forEach(freeElement);
    noteFreed(hanging, why);
}

function noteFreed(els, why) {
    document.querySelectorAll('.layout-note').forEach(n => n.remove());
    const note = document.createElement('div');
    note.className = 'layout-note';
    note.innerHTML = `<span>${escapeHtml(why)}: ${els.length > 1 ? `${els.length} objects are` : 'it is'} now <b>free</b> (placed by hand).</span>
        <button type="button" data-layout-back>Hang it again</button>`;
    document.body.appendChild(note);
    note.querySelector('[data-layout-back]').addEventListener('click', () => {
        els.forEach(hangAgain);
        note.remove();
        markDirty();
        rerender();
    });
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => note.remove(), 8000);
}

// ---------- adding objects ----------

/**
 * Where a new object goes on this slide: the glue `props.on` names, the
 * glue it was dropped on, the glue of the object selected (just after
 * it), or the first glue that takes it. Returns { on, after } or null.
 */
export function hangNew(el, { dropped = false, selected = null } = {}) {
    const slide = hangSlide();
    if (!slide || !canHang(el) || el.type === 'glue') return null;
    const glues = gluesOf(slide);
    if (!glues.length) return null;
    let g = el.on ? findGlue(glues, el.on) : null;
    if (!g && dropped) { const c = centre(el); g = glueAt(slide, c.x, c.y); }
    if (!g && selected && selected.on) g = findGlue(glues, selected.on);
    if (!g) g = glueFor(slide, el);
    if (!g) return null;
    return { on: glueRef(g), after: selected && selected.on && findGlue(glues, selected.on) === g ? selected : membersOf(slide, g).pop() || null };
}

// ---------- the layout's glues on the canvas ----------

const ADD_FOR = { text: ['text', 'Text'], media: ['figure', 'Figure'], figure: ['figure', 'Figure'], plot: ['plot', 'Plot'], table: ['table', 'Table'], input: ['slider', 'Slider'], any: ['text', 'Text'] };

/** The layout's (and master's) glues, faint; the empty ones with buttons adding what they take (only while editing). */
export function showLayoutGlues(canvas) {
    const slide = editedSlide();
    if (!slide || !canvas || isEditingGroup()) return;
    const glues = [...layoutGlues(slide), ...masterGlues(slide)];
    if (!glues.length) return;
    const layer = document.createElement('div');
    layer.className = 'layout-empty-slots';
    layer.innerHTML = glues.map(g => {
        const empty = !membersOf(slide, g).length && !(slide.elements || []).some(x => x.on && findGlue(glues, x.on) === g);
        const nestedHolder = glues.some(x => x.on && findGlue(glues, x.on) === g);
        const adds = empty && !nestedHolder
            ? [...new Set(String(g.accepts || 'any').split(',').map(a => ADD_FOR[a.trim()]).filter(Boolean).map(a => a.join('|')))].map(a => a.split('|'))
            : [];
        const line = Number(g.width) < 2 || Number(g.height) < 2;
        return `<div class="layout-empty${empty ? ' empty' : ''}${line ? ' line' : ''}" style="left:${g.x}px; top:${g.y}px; width:${Math.max(2, g.width)}px; height:${Math.max(2, g.height)}px;">
            <span class="layout-empty-name">${(g.dir || 'down') === 'right' ? '→' : '↓'} ${escapeHtml(g.name || `glue ${g.id}`)}</span>
            ${adds.length ? `<span class="layout-empty-adds">${adds.map(([type, label]) => `<button type="button" data-slot-add="${type}" data-glue="${escapeHtml(glueRef(g))}" title="Add a ${label.toLowerCase()} hanging from this glue">＋ ${label}</button>`).join('')}</span>` : ''}
        </div>`;
    }).join('');
    canvas.insertBefore(layer, canvas.firstChild);
    layer.addEventListener('mousedown', (e) => { if (e.target.closest('[data-slot-add]')) e.stopPropagation(); });
    layer.addEventListener('click', (e) => {
        const b = e.target.closest('[data-slot-add]');
        if (!b) return;
        e.stopPropagation();
        import('./editor.js').then(m => m.insertElement(b.dataset.slotAdd, { on: b.dataset.glue }));
    });
}

// ---------- the panels ----------

const LABELS = { split: 'Column split (% of the slide)', space: 'Space between columns (%)', caption: 'Caption height (%)' };
const paramLabel = (k) => LABELS[k] || k;

/** A small picture of a layout: its glues, with their direction. */
export function layoutPreview(layout, { showTitle = true } = {}) {
    const W = 160, H = 90;
    const params = layout.params || {};
    const boxes = (layout.glues || []).filter(g => !g.on).map(g => {
        const b = layoutBox(g, params, W, H);
        const down = (g.dir || GLUE_DEFAULTS.dir) !== 'right';
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        const arrow = down
            ? `M${cx} ${b.y + 6}V${b.y + b.height - 6}M${cx - 4} ${b.y + b.height - 10}L${cx} ${b.y + b.height - 6}L${cx + 4} ${b.y + b.height - 10}`
            : `M${b.x + 6} ${cy}H${b.x + b.width - 6}M${b.x + b.width - 10} ${cy - 4}L${b.x + b.width - 6} ${cy}L${b.x + b.width - 10} ${cy + 4}`;
        return `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="2" class="lp-glue"/><path d="${arrow}" class="lp-arrow"/>`;
    }).join('');
    const title = showTitle && layout.title !== 'own' ? `<rect x="8" y="4.5" width="144" height="10" rx="2" class="lp-title"/>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" class="layout-preview" aria-hidden="true">${title}${boxes}</svg>`;
}

/** The slide's panel: its layout (pictures, the master's first), the layout's parameters, its title. */
export function slideLayoutField(slide, masterName) {
    if (session.editingMasterIndex !== null) return '';
    const { offered, others } = layoutsFor(masterName);
    const ORIGIN = { builtin: '', user: 'mine', project: 'this project' };
    const card = (l) => {
        const o = ORIGIN[layoutOrigin(l)];
        return `<button type="button" class="layout-card${l.name === slide.layout ? ' on' : ''}" data-layout-pick="${escapeHtml(l.name)}" title="${escapeHtml(l.label || l.name)} (${escapeHtml(l.name)}${o ? `, ${o}` : ', the app\'s'})">${layoutPreview(l)}<span>${escapeHtml(l.label || l.name)}${o ? ` <em class="layout-origin">${o}</em>` : ''}</span></button>`;
    };
    const none = `<button type="button" class="layout-card${slide.layout ? '' : ' on'}" data-layout-pick="" title="No layout: everything placed by hand"><svg viewBox="0 0 160 90" class="layout-preview"><path d="M60 30L100 60M100 30L60 60" class="lp-arrow"/></svg><span>None</span></button>`;
    const grid = (list) => `<div class="layout-cards">${list.map(card).join('')}</div>`;
    const editing = slide._editingLayout;
    if (editing) {
        const l = getLayout(editing.name);
        return `
        <div class="prop-group layout-editing">
            <label>Editing the layout <strong>${escapeHtml((l && l.label) || editing.name)}</strong></label>
            <p class="prop-hint">Its glues are on this slide now: move and resize them, change them in their panel, draw more (the toolbar's Glue menu). Saving changes every slide using it.</p>
            <select class="prop-control" id="layout-save-where" style="width: 100%; margin-bottom: 6px;" title="This project: its layouts.gl. All my projects: My layouts, in your settings folder"><option value="project">Save to this project</option><option value="user">Save for all my projects</option></select>
            <button class="btn btn-primary" data-layout-op="save-edit" style="width: 100%;">Save the layout ${escapeHtml(editing.name)}</button>
            <div class="prop-inline" style="margin-top: 6px;"><input type="text" class="prop-control" id="layout-new-name" placeholder="or a new name, e.g. my-columns" spellcheck="false"><button class="btn btn-secondary" data-layout-op="save-new">Save as new</button></div>
            <button class="btn btn-secondary" data-layout-op="cancel-edit" style="width: 100%; margin-top: 6px;">Cancel (keep the layout as it was)</button>
            <div class="prop-error" id="layout-save-error"></div>
        </div>`;
    }
    let html = `
        <div class="prop-group">
            <label title="A layout's glues arrange the slide's objects: no positions to set by hand">Layout${slide.layout ? `: <strong>${escapeHtml((getLayout(slide.layout) || {}).label || slide.layout)}</strong>` : ''}</label>
            <details class="layout-picker">
                <summary>${slide.layout ? 'Change the layout' : 'Choose a layout'}</summary>
                ${others.length ? `<div class="layout-group-label">This master's layouts</div>${grid(offered)}<div class="layout-group-label">Other layouts</div><div class="layout-cards">${none}${others.map(card).join('')}</div>` : `<div class="layout-cards">${none}${offered.map(card).join('')}</div>`}
            </details>
        </div>`;
    const layout = slide.layout ? getLayout(slide.layout) : null;
    if (slide.layout && !layout) html += `<p class="prop-hint">The layout <strong>${escapeHtml(slide.layout)}</strong> isn't defined (layouts.gl?).</p>`;
    const libraryButton = `<div class="prop-inline" style="margin-top: 6px;">
            <button class="btn btn-secondary" data-layout-op="open-library" style="flex: 1;" title="This project's layouts (its layouts.gl), as text in the source editor">✎ This project's layouts</button>
            <button class="btn btn-secondary" data-layout-op="open-user-library" style="flex: 1;" title="Your layouts for every project (layouts.gl in your settings folder), as text">✎ My layouts</button></div>`;
    if (!layout) {
        if ((slide.elements || []).some(el => el.type === 'glue')) {
            html += `<p class="prop-hint">This slide's glues can become a layout, for other slides to use.</p>
            <select class="prop-control" id="layout-save-where" style="width: 100%; margin-bottom: 6px;" title="This project: its layouts.gl. All my projects: My layouts, in your settings folder"><option value="project">Save to this project</option><option value="user">Save for all my projects</option></select>
            <div class="prop-inline"><input type="text" class="prop-control" id="layout-new-name" placeholder="layout name, e.g. my-columns" spellcheck="false"><button class="btn btn-secondary" data-layout-op="save-new">Save as a layout</button></div>
            <div class="prop-error" id="layout-save-error"></div>`;
        }
        return html + libraryButton;
    }
    const params = paramsFor(slide, layout);
    html += Object.keys(layout.params || {}).filter(k => Number.isFinite(Number(layout.params[k]))).map(k => `
        <div class="prop-group">
            <label title="This slide's value (the layout's: ${escapeHtml(String(layout.params[k]))}); empty: the layout's">${escapeHtml(paramLabel(k))}</label>
            <input type="number" class="prop-control" step="1" data-layout-param="${escapeHtml(k)}"
                   value="${slide.layoutParams && slide.layoutParams[k] !== undefined ? escapeHtml(String(params[k])) : ''}" placeholder="${escapeHtml(String(layout.params[k]))}">
        </div>`).join('');
    // the title: the master's (\slidetitle), or the layout's own (title slides)
    const masterTitle = masterShowsTitle(slide);
    if (layout.title !== 'own' && !masterTitle) {
        html += `<p class="prop-hint">The slide's title comes from its master (a text showing <code>\\slidetitle</code>), which has none yet.</p>
            <button class="btn btn-secondary" data-layout-op="master-title" style="width: 100%;">＋ Put the slide title on the master</button>`;
    } else if (layout.title === 'own' && masterTitle) {
        html += `<p class="prop-hint">This layout has its own title, but the slide's master shows one too.</p>
            <button class="btn btn-secondary" data-layout-op="no-master" style="width: 100%;">No master for this slide</button>`;
    }
    const free = (slide.elements || []).filter(el => !el.on && canHang(el) && el.type !== 'glue').length;
    html += `<p class="prop-hint">Objects hang from the layout's glues, in order (dashed on the canvas). Drag one onto another glue to move it; drop it outside them, resize it or nudge it with the arrows and it becomes free (placed by hand). Hold <strong>Alt</strong> while dragging to keep it as it is.</p>`;
    if (free) html += `<button class="btn btn-secondary" data-layout-op="all-in" style="width: 100%;">⇩ Hang the ${free} free object${free === 1 ? '' : 's'} from the layout</button>`;
    html += `<button class="btn btn-secondary" data-layout-op="edit" style="width: 100%; margin-top: 6px;" title="Its glues come on this slide to move, resize and change; then save the layout (every slide using it changes) or save it as a new one">✎ Edit this layout</button>`;
    html += `<button class="btn btn-secondary" data-layout-op="own" style="width: 100%; margin-top: 6px;" title="Copies the layout's glues onto this slide, to change them here only">Make the layout this slide's own</button>`;
    return html + libraryButton;
}

/** A master's panel: the layouts its slides are offered first. */
export function masterLayoutsField(master) {
    const chosen = String(master.layouts || '').split(',').map(s => s.trim()).filter(Boolean);
    return `
        <div class="prop-group">
            <label title="Its slides are offered these layouts first (none ticked: all of them)">Layouts it offers</label>
            <div class="layout-choices">${allLayouts().map(l => `
                <label class="prop-check"><input type="checkbox" data-master-layout="${escapeHtml(l.name)}" ${chosen.includes(l.name) ? 'checked' : ''}> ${escapeHtml(l.label || l.name)}</label>`).join('')}
            </div>
        </div>`;
}

/** An object's panel: the glue it hangs from, or free. */
export function elementLayoutField(el) {
    const slide = hangSlide();
    if (!slide || !canHang(el)) return '';
    const glues = gluesOf(slide).filter(g => g !== el && !(el.type === 'glue' && hangsUnder(slide, g, el)));
    if (!glues.length) return '';
    const current = el.on ? findGlue(glues, el.on) : null;
    const options = (withNone) => (withNone ? `<option value="" selected>Hang it from…</option>` : '')
        + glues.map(g => `<option value="${escapeHtml(glueRef(g))}" ${g === current ? 'selected' : ''}>${escapeHtml(glueLabel(g))}${accepts(g, el) ? '' : ' ·'}</option>`).join('');
    if (!current) {
        return `
        <div class="prop-group layout-status">
            <label>Glue</label>
            <div class="prop-inline"><span class="layout-free">Free (placed by hand)</span>
                <select class="prop-control" data-layout-op="hang">${options(true)}</select></div>
        </div>`;
    }
    return `
        <div class="prop-group layout-status">
            <label title="It hangs from this glue: its position is the glue's (not written)">Hangs from</label>
            <div class="prop-inline">
                <select class="prop-control" data-layout-op="hang">${options(false)}</select>
                <button class="btn btn-secondary" data-layout-op="free" title="Placed by hand from now on, where it is">Free it</button>
            </div>
        </div>`;
}

/** Does glue `g` hang (directly or not) from `el`? */
function hangsUnder(slide, g, el) {
    const glues = gluesOf(slide);
    let cur = g;
    const seen = new Set();
    while (cur && cur.on && !seen.has(cur)) { seen.add(cur); cur = findGlue(glues, cur.on); if (cur === el) return true; }
    return false;
}

/** The slide takes layout `name` (or none): its objects move to the new layout's glues. */
export function setLayout(slide, name) {
    const before = gluesOf(slide);
    const hadLayoutGlue = (el) => { const g = el.on && findGlue(before, el.on); return g && g.layout; };
    const was = slide.layout;
    if (name) slide.layout = name; else delete slide.layout;
    if (slide.layoutParams && was !== slide.layout) delete slide.layoutParams;
    const els = slide.elements || [];
    if (!slide.layout) { els.forEach(el => { if (hadLayoutGlue(el)) freeElement(el); }); return; }
    const after = gluesOf(slide);
    const nothingHung = !els.some(el => el.on);
    els.forEach(el => {
        if (el.type === 'glue' || !canHang(el)) return;
        // hanging from the old layout: the glue of the same name, else the first that takes it;
        // a slide that had no layout: its objects all hang from the new one
        if (hadLayoutGlue(el) || (!was && nothingHung)) {
            const same = el.on && findGlue(after, el.on);
            const g = same && same.layout ? same : glueFor(slide, el);
            if (g) el.on = glueRef(g); else freeElement(el);
        }
    });
}

/**
 * Copies the layout's glues onto the slide (glue elements, where they are
 * now) and drops the layout. Editing the layout: the slide remembers it
 * (not saved), so its glues can be saved back to it, or given up.
 */
function makeOwn(slide, { editing = false } = {}) {
    const layout = getLayout(slide.layout);
    // editing: the layout's name, its parameters (a "Save as new" starts from them), the slide's
    // values, and the slide's own glues (not part of the layout: left out of it, and kept by Cancel)
    if (editing && layout) {
        slide._editingLayout = {
            name: layout.name, layoutParams: { ...(layout.params || {}) },
            params: slide.layoutParams ? { ...slide.layoutParams } : null,
            ownGlues: (slide.elements || []).filter(el => el.type === 'glue').map(el => el.id),
        };
    }
    const glues = layoutGlues(slide);
    const made = glues.map((g, i) => {
        const el = { type: 'glue', id: allocateId(), name: g.name, x: Math.round(g.x), y: Math.round(g.y), width: Math.round(g.width), height: Math.round(g.height) };
        if (editing && layout) { el._spec = layout.glues[i]; el._box = { x: el.x, y: el.y, width: el.width, height: el.height }; }
        ['dir', 'align', 'pack', 'fit', 'wrap', 'accepts', 'on'].forEach(k => { if (g[k] !== undefined && g[k] !== GLUE_DEFAULTS[k]) el[k] = g[k]; });
        if (Math.round(g.gap) !== GLUE_DEFAULTS.gap) el.gap = Math.round(g.gap);
        return el;
    });
    slide.elements.unshift(...made); // in the layout's order

    delete slide.layout;
    delete slide.layoutParams;
}

const LAYOUT_NAME_RE = /^[A-Za-z][\w-]*$/;

/** The slide's glue elements saved as layout `name` in layouts.gl; the slide then uses it. Returns an error or ''. */
export async function saveAsLayout(slide, name, label = '', { where = 'project' } = {}) {
    name = String(name || '').trim();
    if (!LAYOUT_NAME_RE.test(name)) return 'A layout name: letters, digits, - or _ (starting with a letter).';
    const editing = slide._editingLayout;
    // editing a layout: its glues (copied, or drawn meanwhile), not the slide's own from before
    const glueEls = (slide.elements || []).filter(el => el.type === 'glue' && !(editing && (editing.ownGlues || []).includes(el.id)));
    if (!glueEls.length) return 'Draw some glues first (the toolbar\'s Glue menu).';
    // every glue named (what hangs from it by id now names it)
    glueEls.forEach((g, i) => {
        if (g.name) return;
        let n = `glue${i + 1}`;
        while (glueEls.some(x => x.name === n)) n += 'b';
        const old = String(g.id);
        g.name = n;
        slide.elements.forEach(x => { if (x.on === old) x.on = n; });
    });
    const W = state.slideWidth, H = state.slideHeight, scale = W / 1920;
    const pct = (v, D) => Math.round(Number(v) / D * 1000) / 10;
    const glues = glueEls.map(g => {
        const spec = { name: g.name };
        if (!g.on) {
            ['x', 'y', 'width', 'height'].forEach(k => {
                // unchanged since it was copied from the layout: its formula (=split…) kept
                if (g._spec && g._box && Math.abs(Number(g[k]) - g._box[k]) < 1) spec[k] = g._spec[k];
                else spec[k] = pct(g[k], k === 'x' || k === 'width' ? W : H);
            });
        }
        ['dir', 'align', 'pack', 'fit', 'wrap', 'accepts', 'on'].forEach(k => { if (g[k] !== undefined && g[k] !== '') spec[k] = g[k]; });
        if (g.gap !== undefined && g.gap !== '') spec.gap = Math.round(Number(g.gap) / scale);
        return spec;
    });
    const prev = getLayout(name);
    // its parameters: the layout's of that name, else (saved as new) those of the layout being edited
    const params = prev ? { ...(prev.params || {}) } : editing && editing.layoutParams ? { ...editing.layoutParams } : {};
    const layout = { name, label: label || (prev && prev.label) || name, params, glues, source: where === 'user' ? 'user' : 'layouts.gl' };
    if (prev && prev.title === 'own') layout.title = 'own';
    if (where === 'user') {
        // for every project: the user's layouts (their settings folder); the project's own of that name goes, or it would win
        setUserLayouts([...getUserLayouts().filter(l => l.name !== name), layout]);
        state.layouts = (state.layouts || []).filter(l => l.name !== name);
        await saveUserLayouts();
    } else {
        if (!(state.imports || []).includes('layouts.gl')) {
            state.imports = [...(state.imports || []), 'layouts.gl'];
            await loadImportedLibraries(); // what layouts.gl already holds, before adding to it
        }
        state.layouts = [...(state.layouts || []).filter(l => l.name !== name), layout];
    }
    slide.elements = slide.elements.filter(el => !glueEls.includes(el));
    slide.layout = name;
    if (editing && editing.params) slide.layoutParams = editing.params; // the slide's values (same parameters)
    else delete slide.layoutParams;
    delete slide._editingLayout;
    markDirty();
    await saveChangedLibraries();
    return '';
}

/** Gives up editing the layout: the copied glues go, the slide uses the layout as before. */
function cancelLayoutEdit(slide) {
    const editing = slide._editingLayout;
    if (!editing) return;
    // the glues copied from the layout or drawn meanwhile go; the slide's own from before stay
    const own = new Set(editing.ownGlues || []);
    slide.elements = slide.elements.filter(el => !(el.type === 'glue' && (el._spec || (editing.ownGlues && !own.has(el.id)))));
    slide.layout = editing.name;
    if (editing.params) slide.layoutParams = editing.params;
    delete slide._editingLayout;
}

/** A text with the slide's title at the top of the slide's master (a master made if there is none). */
function titleOnMaster(slide) {
    let m = masterOf(slide);
    if (!m) {
        if (!(state.masters || []).length) createMaster();
        m = state.masters[0];
        if (slide.master === 'none') setSlideMaster(slide, m.name);
    }
    const W = state.slideWidth, H = state.slideHeight;
    m.elements.push({
        type: 'text', id: allocateId(), x: Math.round(0.05 * W), y: Math.round(0.05 * H), width: Math.round(0.9 * W), height: Math.round(0.12 * H),
        content: '\\slidetitle', fontSize: Math.round(60 * W / 1920), textAlign: 'left',
    });
}

/** The panel's layout and glue controls (change and click); true if handled. */
export function onLayoutPanel(e, el) {
    const t = e.target;
    const slide = currentSlide();
    if (!slide) return false;
    const opNode = t.closest && t.closest('[data-layout-op]');
    const op = opNode ? opNode.dataset.layoutOp : null;
    const pick = t.closest && t.closest('[data-layout-pick]');
    if (e.type === 'click' && pick) { setLayout(slide, pick.dataset.layoutPick); return true; }
    if (e.type === 'change' && t.dataset.layoutParam) {
        const k = t.dataset.layoutParam;
        slide.layoutParams = { ...(slide.layoutParams || {}) };
        if (t.value === '' || !Number.isFinite(Number(t.value))) delete slide.layoutParams[k];
        else slide.layoutParams[k] = Number(t.value);
        if (!Object.keys(slide.layoutParams).length) delete slide.layoutParams;
        return true;
    }
    if (e.type === 'change' && t.dataset.masterLayout !== undefined) {
        const master = state.masters[session.editingMasterIndex];
        if (!master) return false;
        const names = [...document.querySelectorAll('[data-master-layout]')].filter(c => c.checked).map(c => c.dataset.masterLayout);
        if (names.length) master.layouts = names.join(',');
        else delete master.layouts;
        return true;
    }
    if (e.type === 'change' && op === 'hang' && el) {
        if (!t.value) return false;
        el.on = t.value;
        const g = findGlue(gluesOf(slide), t.value);
        if (g) keepingSelection(() => hangLast(slide, el, g));
        return true;
    }
    if (e.type !== 'click') return false;
    if (op === 'free' && el) { freeElement(el); return true; }
    if (op === 'all-in') {
        (slide.elements || []).filter(x => !x.on && canHang(x) && x.type !== 'glue').forEach(x => { const g = glueFor(slide, x); if (g) x.on = glueRef(g); });
        return true;
    }
    if (op === 'own') { makeOwn(slide); return true; }
    if (op === 'edit') { makeOwn(slide, { editing: true }); return true; }
    if (op === 'cancel-edit') { cancelLayoutEdit(slide); return true; }
    if (op === 'open-library') { import('./inspector/index.js').then(m => m.openLibraryFile('layouts.gl')); return false; }
    if (op === 'open-user-library') { import('./inspector/index.js').then(m => m.openLibraryFile(USER_LAYOUTS)); return false; }
    if (op === 'save-edit' || op === 'save-new') {
        const name = op === 'save-edit' ? slide._editingLayout.name : (document.getElementById('layout-new-name') || {}).value;
        const where = (document.getElementById('layout-save-where') || {}).value || 'project';
        saveAsLayout(slide, name, '', { where }).then(err => {
            if (err) { const box = document.getElementById('layout-save-error'); if (box) box.textContent = err; return; }
            rerender();
        });
        return false;
    }
    if (op === 'master-title') { titleOnMaster(slide); return true; }
    if (op === 'no-master') { setSlideMaster(slide, 'none'); return true; }
    return false;
}

/** A new slide after `prev`: the same layout as it (after a title or section slide: title and content). */
export function layoutForNewSlide(prev) {
    if (!prev || !prev.layout) return null;
    const l = getLayout(prev.layout);
    if (l && l.title === 'own') return getLayout('title-content') ? 'title-content' : null;
    return prev.layout;
}

// ---------- the right-click menu (editor/inspector/contextMenu.js) ----------

/** For a right-click on an object: Hang from <each glue> / Free it. */
export function glueMenuItems(el) {
    const slide = hangSlide();
    if (!slide || !el || !canHang(el)) return [];
    const list = activeElements();
    if (!list.includes(el)) return []; // inside a group being looked at, not edited
    const glues = gluesOf(slide).filter(g => g !== el && !(el.type === 'glue' && hangsUnder(slide, g, el)));
    const current = el.on ? findGlue(glues, el.on) : null;
    const done = () => { markDirty(); rerender(); };
    const items = glues.filter(g => g !== current).map(g => ({
        icon: '⫶', label: `Hang from ${glueLabel(g)}`,
        run: () => { keepingSelection(() => hangLast(slide, el, g)); done(); },
    }));
    if (current) items.push({ icon: '✋', label: `Free it (hangs from ${glueLabel(current)})`, run: () => { freeElement(el); done(); } });
    return items;
}

/** Hangs `el` from glue `g`, last of its objects. */
function hangLast(slide, el, g) {
    el.on = glueRef(g);
    const list = slide.elements;
    list.splice(list.indexOf(el), 1);
    const ms = membersOf(slide, g).filter(x => x !== el);
    list.splice(ms.length ? list.indexOf(ms[ms.length - 1]) + 1 : list.length, 0, el);
}
