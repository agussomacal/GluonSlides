// ============================================================
// core/layouts.js — Slide layouts: named sets of slots that place a
// slide's elements by their order, so they need no x / y of their own
// (docs/layouts.md).
//
//   .layout {text-figure} split:45 gap:3
//   	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
//   	.slot {text} x:5 y:21 width:"=split" height:70 accepts:text,table fill:stack
//   	.slot {figure} x:"=5 + split + gap" y:21 width:"=90 - split - gap" height:70 accepts:media fill:fit
//
//   .slide {Results} layout:text-figure split:40 id:10
//   .element.text id:11            ← no x / y: placed by the layout (the title slot)
//   .element.plot id:12            ← the next slot that takes it
//   .element.text id:13 x:… y:…    ← x / y written: free, placed by hand
//
// Slot geometry is in percent of the slide; a value may be a formula of
// the layout's parameters ("=split"), which a slide may change
// (split:40). Each element without x / y goes, in order, to the first
// slot that accepts it and has room (fit: one; stack / row / grid: any
// number), or to the slot `slot:` names. Positions are computed when the
// slide is drawn (applyLayouts, before formulas) and not saved.
// ============================================================

import { state } from './state.js';
import { compileFormula } from './liveEngine.js';
import { ElementRegistry } from './registry.js';

// what a slot's `accepts` names: element types, or groups of them
const KIND_GROUPS = {
    text: ['text', 'columns'],
    media: ['figure', 'plot', 'table', 'macro', 'group', 'shape', 'path'],
    figure: ['figure'], plot: ['plot'], table: ['table'],
    input: ['slider', 'checkbox', 'numberbox', 'textbox', 'choice', 'colorkey'],
    any: null,
};

/** The layouts that come with the app (a project's layouts.gl can add to them or redefine one). */
export const BUILTIN_LAYOUTS = `
.layout {title} label:"Title slide"
	.slot {title} x:8 y:30 width:84 height:20 accepts:text fill:fit
	.slot {subtitle} x:8 y:54 width:84 height:30 accepts:text fill:stack

.layout {section} label:"Section"
	.slot {title} x:8 y:38 width:84 height:24 accepts:text fill:fit

.layout {title-content} label:"Title and content"
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {body} x:5 y:21 width:90 height:71 accepts:any fill:stack

.layout {text-figure} label:"Text, figure on the right" split:45 gap:3
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {text} x:5 y:21 width:"=split" height:71 accepts:text,table,input fill:stack
	.slot {figure} x:"=5 + split + gap" y:21 width:"=90 - split - gap" height:71 accepts:media fill:stack

.layout {figure-text} label:"Figure on the left, text" split:55 gap:3
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {figure} x:5 y:21 width:"=split" height:71 accepts:media fill:stack
	.slot {text} x:"=5 + split + gap" y:21 width:"=90 - split - gap" height:71 accepts:text,table,input fill:stack

.layout {two-columns} label:"Two columns" split:50 gap:3
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {left} x:5 y:21 width:"=split - gap / 2" height:71 accepts:any fill:stack max:2
	.slot {right} x:"=5 + split + gap / 2" y:21 width:"=90 - split - gap / 2" height:71 accepts:any fill:stack

.layout {figure} label:"One big figure" caption:12
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {figure} x:5 y:20 width:90 height:"=72 - caption" accepts:media fill:fit
	.slot {caption} x:5 y:"=94 - caption" width:90 height:"=caption" accepts:text fill:stack

.layout {two-figures} label:"Two figures side by side" caption:10
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {figures} x:5 y:20 width:90 height:"=72 - caption" accepts:media fill:row
	.slot {caption} x:5 y:"=94 - caption" width:90 height:"=caption" accepts:text fill:row

.layout {grid} label:"A grid of figures"
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {figures} x:5 y:20 width:90 height:72 accepts:media fill:grid
	.slot {notes} x:5 y:93 width:90 height:5 accepts:text fill:row

.layout {comparison} label:"Comparison (two columns, text over figure)" split:50 gap:3
	.slot {title} x:5 y:5 width:90 height:12 accepts:text fill:fit
	.slot {left-text} x:5 y:20 width:"=split - gap / 2" height:16 accepts:text fill:fit
	.slot {right-text} x:"=5 + split + gap / 2" y:20 width:"=90 - split - gap / 2" height:16 accepts:text fill:fit
	.slot {left-figure} x:5 y:38 width:"=split - gap / 2" height:54 accepts:media fill:fit
	.slot {right-figure} x:"=5 + split + gap / 2" y:38 width:"=90 - split - gap / 2" height:54 accepts:media fill:fit
`;

// ---------- reading and writing ----------

/** [{ name, label, params, slots, source }] from .layout blocks (slots as their own lines). */
export function parseLayouts(text, source, parseLine) {
    const out = [];
    let cur = null;
    String(text || '').split('\n').forEach(raw => {
        const line = raw.replace(/\s+$/, '');
        if (!line.trim() || line.trim().startsWith('#')) return;
        const m = /^\s*\.(layout|slot)\b(.*)$/.exec(line);
        if (!m) return;
        const { braceArg, params } = parseLine(m[2]);
        if (m[1] === 'layout') {
            const { label, ...rest } = params;
            cur = { name: braceArg, label: label || braceArg, params: numbersOf(rest), slots: [], source };
            out.push(cur);
        } else if (cur) {
            cur.slots.push(slotFrom(braceArg, params));
        }
    });
    return out;
}

function numbersOf(params) {
    return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Number.isFinite(Number(v)) && v !== '' ? Number(v) : v]));
}

function slotFrom(name, params) {
    const num = (v, d) => (v === undefined || v === '' ? d : Number.isFinite(Number(v)) ? Number(v) : String(v));
    return {
        name,
        x: num(params.x, 0), y: num(params.y, 0), width: num(params.width, 100), height: num(params.height, 100),
        accepts: String(params.accepts || 'any').split(',').map(s => s.trim()).filter(Boolean),
        fill: ['fit', 'stack', 'row', 'grid'].includes(params.fill) ? params.fill : 'stack',
        max: params.max !== undefined ? Number(params.max) : undefined,
        align: params.align,
    };
}

/** The .layout block of one layout, as written in layouts.gl. */
export function serializeLayout(layout, encode) {
    // formulas always quoted (x:"=margin"), as elements' are
    const quote = (v) => (typeof v === 'string' && v.trim().startsWith('=') ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : encode(v));
    const p = Object.entries(layout.params || {}).map(([k, v]) => `${k}:${quote(v)}`).join(' ');
    const lines = [`.layout {${layout.name}}${layout.label && layout.label !== layout.name ? ` label:${quote(layout.label)}` : ''}${p ? ` ${p}` : ''}`];
    layout.slots.forEach(s => {
        const extra = [s.max !== undefined ? `max:${s.max}` : '', s.align ? `align:${s.align}` : ''].filter(Boolean).join(' ');
        lines.push(`\t.slot {${s.name}} x:${quote(s.x)} y:${quote(s.y)} width:${quote(s.width)} height:${quote(s.height)} accepts:${s.accepts.join(',')} fill:${s.fill}${extra ? ` ${extra}` : ''}`);
    });
    return lines;
}

// ---------- the layouts known ----------

let builtins = null;
/** Sets the parser (from core/gl/glformat.js: no import cycle) and reads the built-in layouts. */
export function initLayouts(parseLine) {
    builtins = parseLayouts(BUILTIN_LAYOUTS, 'builtin', parseLine);
}

/** Every layout: the built-in ones, then the project's (layouts.gl, the project file), which win by name. */
export function allLayouts() {
    const byName = new Map((builtins || []).map(l => [l.name, l]));
    (state.layouts || []).forEach(l => byName.set(l.name, l));
    return [...byName.values()];
}

export function getLayout(name) {
    return allLayouts().find(l => l.name === name) || null;
}

/** The layouts a master offers first (its layouts:a,b,c), then the others. */
export function layoutsFor(masterName) {
    const all = allLayouts();
    const master = (state.masters || []).find(m => m.name === masterName) || (state.masters || [])[0];
    const offered = master && master.layouts ? String(master.layouts).split(',').map(s => s.trim()).filter(Boolean) : null;
    if (!offered) return { offered: all, others: [] };
    return { offered: offered.map(n => all.find(l => l.name === n)).filter(Boolean), others: all.filter(l => !offered.includes(l.name)) };
}

// ---------- placing ----------

const kindOf = (el) => el.type;

/** Does slot `slot` take element `el`? */
export function accepts(slot, el) {
    return slot.accepts.some(a => {
        const group = KIND_GROUPS[a];
        if (a === 'any' || group === null) return true;
        return group ? group.includes(kindOf(el)) : a === kindOf(el);
    });
}

/** A slot's box in slide pixels, its formulas worked out with the layout's parameters (and the slide's). */
export function slotBox(slot, params, W = state.slideWidth, H = state.slideHeight) {
    const value = (v) => {
        if (typeof v === 'number') return v;
        const src = String(v).trim().replace(/^=\s*/, '');
        const f = compileFormula(src, 'python');
        if (f.error) return 0;
        try { return Number(f.exec(Object.assign(Object.create(null), params))) || 0; } catch (e) { return 0; }
    };
    return { x: value(slot.x) / 100 * W, y: value(slot.y) / 100 * H, width: value(slot.width) / 100 * W, height: value(slot.height) / 100 * H };
}

/** The layout's parameters for a slide: its defaults, then the slide's own (split:40). */
export function paramsFor(slide, layout) {
    const out = { ...(layout.params || {}) };
    Object.entries(slide.layoutParams || {}).forEach(([k, v]) => { if (Number.isFinite(Number(v))) out[k] = Number(v); });
    return out;
}

const isMedia = (el) => ['figure', 'plot', 'table', 'macro', 'group', 'shape', 'path'].includes(el.type);

/** About how tall a text is in a box this wide (its words, its font size). */
function textHeight(el, width) {
    const fs = Number(el.fontSize) || 32;
    const text = String(el.content || el.text || '').replace(/[*_`#>$\\{}]/g, '');
    const perLine = Math.max(8, Math.floor(width / (fs * 0.52)));
    const lines = text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0);
    return Math.ceil(lines * fs * 1.35 + fs * 0.6);
}

/** Its proportions (width ÷ height), as it was last drawn. */
const aspect = (el) => (Number(el.ratio) > 0 ? Number(el.ratio) : Number(el.width) > 0 && Number(el.height) > 0 ? el.width / el.height : 4 / 3);

/** Puts the elements of one slot in its box. */
function fillSlot(slot, box, els) {
    if (!els.length) return;
    const gap = Math.min(box.width, box.height) * 0.04;
    const contain = (el, b) => {
        const a = aspect(el);
        let w = b.width;
        let h = w / a;
        if (h > b.height) { h = b.height; w = h * a; }
        return { x: b.x + (b.width - w) / 2, y: b.y + (b.height - h) / 2, width: w, height: h };
    };
    const place = (el, b) => {
        if (isMedia(el) && el.type !== 'table' && !(Number(el.ratio) > 0)) el.ratio = Math.round(aspect(el) * 1000) / 1000; // kept from now on
        const r = isMedia(el) && el.type !== 'table' ? contain(el, b) : b;
        el.x = Math.round(r.x);
        el.y = Math.round(r.y);
        el.width = Math.max(10, Math.round(r.width));
        el.height = Math.max(10, Math.round(r.height));
    };
    const fill = slot.fill === 'fit' && els.length > 1 ? 'stack' : slot.fill;
    if (fill === 'fit') { place(els[0], box); return; }
    if (fill === 'row' || fill === 'grid') {
        const cols = fill === 'row' ? els.length : Math.ceil(Math.sqrt(els.length));
        const rows = Math.ceil(els.length / cols);
        const w = (box.width - gap * (cols - 1)) / cols;
        const h = (box.height - gap * (rows - 1)) / rows;
        els.forEach((el, i) => place(el, { x: box.x + (i % cols) * (w + gap), y: box.y + Math.floor(i / cols) * (h + gap), width: w, height: h }));
        return;
    }
    // stack: one under the other, each as tall as it needs (a figure: as its proportions ask), shrunk together to fit
    const wants = els.map(el => (isMedia(el) && el.type !== 'table' ? box.width / aspect(el) : textHeight(el, box.width)));
    const room = box.height - gap * (els.length - 1);
    const total = wants.reduce((a, b) => a + b, 0);
    const k = total > room ? room / total : 1;
    let y = box.y;
    els.forEach((el, i) => {
        const h = wants[i] * k;
        place(el, { x: box.x, y, width: box.width, height: h });
        if (!isMedia(el) || el.type === 'table') el.height = Math.max(10, Math.round(h)); // a text: its share
        y += h + gap;
    });
}

/**
 * Which slot each laid-out element goes to: [{ slot, els }] in the layout's
 * order. An element names its slot (slot:figure) or takes, in order, the
 * first slot that accepts it and has room; when every slot that accepts
 * it is full, the last of them.
 */
export function assign(slide, layout) {
    const groups = layout.slots.map(slot => ({ slot, els: [] }));
    const room = (g) => (g.slot.max !== undefined ? g.els.length < g.slot.max : g.slot.fill !== 'fit' || g.els.length < 1);
    (slide.elements || []).forEach(el => {
        if (!el.inLayout) return;
        let g = el.slot ? groups.find(x => x.slot.name === el.slot) : null;
        if (!g) g = groups.find(x => accepts(x.slot, el) && room(x));
        if (!g) g = [...groups].reverse().find(x => accepts(x.slot, el));
        if (g) g.els.push(el);
    });
    return groups;
}

/** Places the laid-out elements of one slide. */
export function layoutSlide(slide) {
    const layout = slide.layout ? getLayout(slide.layout) : null;
    if (!layout) return;
    const params = paramsFor(slide, layout);
    const groups = assign(slide, layout);
    groups.forEach(({ slot, els }) => fillSlot(slot, slotBox(slot, params), els));
    // one no slot takes: free, where it is (so its position is written)
    const placed = new Set(groups.flatMap(g => g.els));
    (slide.elements || []).forEach(el => { if (el.inLayout && !placed.has(el)) el.inLayout = false; });
}

/** Places the laid-out elements of every slide (before formulas: a formula on x still wins). */
export function applyLayouts() {
    (state.slides || []).forEach(s => { if (s.layout) layoutSlide(s); });
}

/** The slot under a slide point, for dropping: { slot, box } or null. */
export function slotAt(slide, x, y) {
    const layout = slide && slide.layout ? getLayout(slide.layout) : null;
    if (!layout) return null;
    const params = paramsFor(slide, layout);
    // the smallest slot containing the point (a caption over a figure area)
    let best = null;
    layout.slots.forEach(slot => {
        const box = slotBox(slot, params);
        if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) {
            if (!best || box.width * box.height < best.box.width * best.box.height) best = { slot, box };
        }
    });
    return best;
}

/** Element types that can go in a layout (not connectors, not animations…). */
export function canBeLaidOut(el) {
    if (!el || el.type === 'animation') return false;
    if (el.type === 'path' && (el.from || el.to)) return false; // attached to shapes: follows them
    const def = ElementRegistry.get(el.type);
    return Boolean(def);
}
