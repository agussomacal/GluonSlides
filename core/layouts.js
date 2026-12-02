// ============================================================
// core/layouts.js — Glue and layouts (docs/layouts.md).
//
// A GLUE is a box that arranges the objects hanging from it, in order,
// one after the other in its direction:
//
//   .element.glue id:20 name:body x:96 y:220 width:1728 height:780 dir:right gap:40
//   .element.text id:21 on:body          ← hangs from it: no x / y written
//   .element.figure id:22 on:body
//
//   dir    down | right            the order's direction
//   align  start | center | end    across it (left / center / right going down,
//                                  top / center / bottom going right)
//   pack   start | center | end | spread   along it
//   gap    pixels between objects
//   fit    none | fill             none: they keep their own size (written in the
//                                  file); fill: sized by the glue (its width going
//                                  down, its height going right; shrunk together
//                                  when too long) — their size isn't written
//   wrap   yes: rows / columns (a grid)
//   accepts what new objects it takes first (text, media, input, any…)
//
// A glue can hang from another glue (on:), so rows of columns are glues
// in a glue. A LAYOUT is a named set of glues, in percent of the slide
// (formulas of the layout's parameters allowed), used by a slide by
// reference (layout:text-figure split:40): its glues are on every slide
// using it, not copied. A slide's objects hang from its own glues, its
// layout's or its master's, by name (or id).
//
// Positions are computed when slides are drawn (applyLayouts, before
// formulas: a formula on x still wins) and are not saved.
// ============================================================

import { state } from './state.js';
import { compileFormula } from './liveEngine.js';
import { ElementRegistry } from './registry.js';

// what a glue's `accepts` names: element types, or groups of them
const KIND_GROUPS = {
    text: ['text', 'columns'],
    media: ['figure', 'plot', 'table', 'macro', 'group', 'shape', 'path'],
    figure: ['figure'], plot: ['plot'], table: ['table'],
    input: ['slider', 'checkbox', 'numberbox', 'textbox', 'choice', 'colorkey'],
    any: null,
};

export const GLUE_DEFAULTS = { dir: 'down', align: 'center', pack: 'start', gap: 24, fit: 'none', wrap: 'no' };

/** Does glue `g` size what hangs from it (fit:fill; the old fit:shrink too)? */
export const sizesMembers = (g) => Boolean(g) && (g.fit === 'fill' || g.fit === 'shrink');

/**
 * The layouts that come with the app. Glue boxes are in percent of the
 * slide; `gap` in pixels (of a 1920-wide slide). The slide's title comes
 * from its master (a text with \slidetitle), except title:own layouts.
 */
export const BUILTIN_LAYOUTS = `
.layout {title} label:"Title slide" title:own
	.glue {main} x:10 y:22 width:80 height:56 dir:down align:center pack:center gap:40 fit:fill accepts:any

.layout {section} label:"Section" title:own
	.glue {main} x:10 y:30 width:80 height:40 dir:down align:center pack:center fit:fill accepts:any

.layout {title-content} label:"Title and content"
	.glue {body} x:5 y:21 width:90 height:72 dir:down align:start fit:fill accepts:any

.layout {text-figure} label:"Text, figure on the right" split:45 space:3
	.glue {text} x:5 y:21 width:"=split" height:72 dir:down align:start fit:fill accepts:text,table,input
	.glue {figure} x:"=5 + split + space" y:21 width:"=90 - split - space" height:72 dir:down align:center pack:center fit:fill accepts:media

.layout {figure-text} label:"Figure on the left, text" split:55 space:3
	.glue {figure} x:5 y:21 width:"=split" height:72 dir:down align:center pack:center fit:fill accepts:media
	.glue {text} x:"=5 + split + space" y:21 width:"=90 - split - space" height:72 dir:down align:start fit:fill accepts:text,table,input

.layout {two-columns} label:"Two columns" split:50 space:3
	.glue {left} x:5 y:21 width:"=split - space / 2" height:72 dir:down align:start fit:fill accepts:any
	.glue {right} x:"=5 + split + space / 2" y:21 width:"=90 - split - space / 2" height:72 dir:down align:start fit:fill accepts:any

.layout {comparison} label:"Comparison: two columns, text over figure" split:50 space:3
	.glue {left} x:5 y:21 width:"=split - space / 2" height:72 dir:down align:center fit:fill accepts:any
	.glue {right} x:"=5 + split + space / 2" y:21 width:"=90 - split - space / 2" height:72 dir:down align:center fit:fill accepts:any

.layout {figure} label:"One big figure" caption:12
	.glue {figure} x:5 y:21 width:90 height:"=70 - caption" dir:down align:center pack:center fit:fill accepts:media
	.glue {caption} x:5 y:"=93 - caption" width:90 height:"=caption" dir:down align:center fit:fill accepts:text

.layout {two-figures} label:"Two figures side by side" caption:10
	.glue {figures} x:5 y:21 width:90 height:"=70 - caption" dir:right align:center pack:spread gap:48 fit:fill accepts:media
	.glue {caption} x:5 y:"=93 - caption" width:90 height:"=caption" dir:right align:start pack:spread gap:48 fit:fill accepts:text

.layout {grid} label:"A grid of figures"
	.glue {figures} x:5 y:21 width:90 height:66 dir:right align:center pack:center fit:fill wrap:yes accepts:media
	.glue {notes} x:5 y:89 width:90 height:7 dir:right align:center fit:fill accepts:text

.layout {rows} label:"Two rows of objects"
	.glue {top} x:5 y:21 width:90 height:34 dir:right align:center pack:spread fit:fill accepts:any
	.glue {bottom} x:5 y:59 width:90 height:34 dir:right align:center pack:spread fit:fill accepts:any
`;

// ---------- reading and writing layouts ----------

const GLUE_KEYS = ['x', 'y', 'width', 'height', 'dir', 'align', 'pack', 'gap', 'fit', 'wrap', 'accepts', 'on'];

/** [{ name, label, title, params, glues, source }] from .layout blocks (each glue on its own .glue line). */
export function parseLayouts(text, source, parseLine) {
    const out = [];
    let cur = null;
    String(text || '').split('\n').forEach(raw => {
        const line = raw.replace(/\s+$/, '');
        if (!line.trim() || line.trim().startsWith('#')) return;
        const m = /^\s*\.(layout|glue)\b(.*)$/.exec(line);
        if (!m) return;
        const { braceArg, params } = parseLine(m[2]);
        if (m[1] === 'layout') {
            const { label, title, ...rest } = params;
            cur = { name: braceArg, label: label || braceArg, params: numbersOf(rest), glues: [], source };
            if (title === 'own') cur.title = 'own';
            out.push(cur);
        } else if (cur) {
            cur.glues.push(glueSpec(braceArg, params));
        }
    });
    return out;
}

function numbersOf(params) {
    return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Number.isFinite(Number(v)) && v !== '' ? Number(v) : v]));
}

function glueSpec(name, params) {
    const num = (v, d) => (v === undefined || v === '' ? d : Number.isFinite(Number(v)) ? Number(v) : String(v));
    const spec = { name, x: num(params.x, 0), y: num(params.y, 0), width: num(params.width, 100), height: num(params.height, 100) };
    ['dir', 'align', 'pack', 'fit', 'wrap', 'accepts', 'on'].forEach(k => { if (params[k] !== undefined && params[k] !== '') spec[k] = params[k]; });
    if (params.gap !== undefined && params.gap !== '') spec.gap = num(params.gap, GLUE_DEFAULTS.gap);
    return spec;
}

/** The .layout block of one layout, as written in layouts.gl. */
export function serializeLayout(layout, encode) {
    // formulas always quoted (x:"=split"), as elements' are
    const quote = (v) => (typeof v === 'string' && v.trim().startsWith('=') ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : encode(v));
    const p = Object.entries(layout.params || {}).map(([k, v]) => `${k}:${quote(v)}`).join(' ');
    const lines = [`.layout {${layout.name}}${layout.label && layout.label !== layout.name ? ` label:${quote(layout.label)}` : ''}${layout.title === 'own' ? ' title:own' : ''}${p ? ` ${p}` : ''}`];
    (layout.glues || []).forEach(g => {
        const parts = GLUE_KEYS.filter(k => g[k] !== undefined && g[k] !== '').map(k => `${k}:${quote(g[k])}`);
        lines.push(`\t.glue {${g.name}} ${parts.join(' ')}`);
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

/** The layout's parameters for a slide: its defaults, then the slide's own (split:40). */
export function paramsFor(slide, layout) {
    const out = { ...(layout.params || {}) };
    Object.entries(slide.layoutParams || {}).forEach(([k, v]) => { if (Number.isFinite(Number(v))) out[k] = Number(v); });
    return out;
}

/** A layout glue's box in slide pixels (percent of the slide, formulas of the parameters). */
export function layoutBox(spec, params, W = state.slideWidth, H = state.slideHeight) {
    const value = (v) => {
        if (typeof v === 'number') return v;
        const src = String(v).trim().replace(/^=\s*/, '');
        const f = compileFormula(src, 'python');
        if (f.error) return 0;
        try { return Number(f.exec(Object.assign(Object.create(null), params))) || 0; } catch (e) { return 0; }
    };
    return { x: value(spec.x) / 100 * W, y: value(spec.y) / 100 * H, width: value(spec.width) / 100 * W, height: value(spec.height) / 100 * H };
}

// ---------- the glues of a slide ----------

const layoutGlueCache = new WeakMap(); // slide → its layout's glues (the same objects from draw to draw)

/** The master a slide shows (null for a master, or master:none). */
export function masterOf(slide) {
    if (!slide || !(state.slides || []).includes(slide) || slide.master === 'none') return null;
    const list = state.masters || [];
    return (slide.master && list.find(m => m.name === slide.master)) || list[0] || null;
}

/** The glues of a slide's layout (virtual: { type:'glue', name, …, layout: true }), boxes worked out. */
export function layoutGlues(slide) {
    const layout = slide && slide.layout ? getLayout(slide.layout) : null;
    if (!layout) return [];
    const params = paramsFor(slide, layout);
    const kept = layoutGlueCache.get(slide) || [];
    const scale = state.slideWidth / 1920;
    const glues = layout.glues.map(spec => {
        const box = spec.on ? { x: 0, y: 0, width: 0, height: 0 } : layoutBox(spec, params);
        const prev = kept.find(g => g.name === spec.name && g.layoutName === layout.name);
        return Object.assign(prev || {}, { ...GLUE_DEFAULTS, ...spec, ...box, gap: Number(spec.gap ?? GLUE_DEFAULTS.gap) * scale, type: 'glue', layout: true, layoutName: layout.name });
    });
    layoutGlueCache.set(slide, glues);
    return glues;
}

/** The glue elements of a slide's master. */
export function masterGlues(slide) {
    const m = masterOf(slide);
    return m ? (m.elements || []).filter(el => el.type === 'glue') : [];
}

/** The glues a slide's objects can hang from: its own glue elements, its layout's, its master's. */
export function gluesOf(slide) {
    if (!slide) return [];
    return [...(slide.elements || []).filter(el => el.type === 'glue'), ...layoutGlues(slide), ...masterGlues(slide)];
}

/** The glue `ref` (a name or an id) names, among `glues`. */
export function findGlue(glues, ref) {
    if (ref === undefined || ref === null || ref === '') return null;
    const r = String(ref);
    return glues.find(g => g.name === r) || glues.find(g => g.id !== undefined && g.id !== null && String(g.id) === r) || null;
}

/** What an object writes in on: for glue `g` (its name, else its id). */
export const glueRef = (g) => (g.name ? g.name : String(g.id));

// ---------- arranging ----------

/** Does glue `g` take element `el` first (its accepts)? */
export function accepts(g, el) {
    const list = String(g.accepts || 'any').split(',').map(s => s.trim()).filter(Boolean);
    return list.some(a => {
        const group = KIND_GROUPS[a];
        if (a === 'any' || group === null) return true;
        return group ? group.includes(el.type) : a === el.type;
    });
}

const FLOW = new Set(['text', 'columns', 'table']); // as tall as their words, as wide as they are given
const KEEPS_RATIO = new Set(['figure', 'plot', 'shape', 'path', 'macro', 'group']);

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

const setBox = (el, b) => {
    el.x = Math.round(b.x);
    el.y = Math.round(b.y);
    el.width = Math.max(4, Math.round(b.width));
    el.height = Math.max(4, Math.round(b.height));
};

/** Puts the members of glue `g` in it, in order. */
export function arrange(g, members) {
    if (!members.length) return;
    const down = (g.dir || 'down') !== 'right';
    // along (A) and across (C): one piece of code for both directions
    const A = down ? { pos: 'y', size: 'height' } : { pos: 'x', size: 'width' };
    const C = down ? { pos: 'x', size: 'width' } : { pos: 'y', size: 'height' };
    const length = Math.max(0, Number(g[A.size]) || 0);
    const cross = Math.max(0, Number(g[C.size]) || 0);
    const gap = Number.isFinite(Number(g.gap)) ? Number(g.gap) : GLUE_DEFAULTS.gap;
    const fill = sizesMembers(g);
    const align = g.align || GLUE_DEFAULTS.align;
    const pack = g.pack || GLUE_DEFAULTS.pack;
    if (fill) members.forEach(el => { if (KEEPS_RATIO.has(el.type) && !(Number(el.ratio) > 0)) el.ratio = Math.round(aspect(el) * 1000) / 1000; });

    // a grid: equal cells; filled, each object as big as fits in its own, else its own size, centred
    if (g.wrap === 'yes' && members.length > 1) {
        const n = members.length;
        const cols = Math.ceil(Math.sqrt(n));
        const rows = Math.ceil(n / cols);
        const cellW = (Number(g.width) - gap * (cols - 1)) / cols;
        const cellH = (Number(g.height) - gap * (rows - 1)) / rows;
        members.forEach((el, i) => {
            const r = down ? i % rows : Math.floor(i / cols);
            const c = down ? Math.floor(i / rows) : i % cols;
            placeIn(el, { x: g.x + c * (cellW + gap), y: g.y + r * (cellH + gap), width: cellW, height: cellH }, fill);
        });
        return;
    }

    // each one's size: [along, across, kind]
    const sizes = members.map(el => {
        const own = [Number(el[A.size]) || 100, Number(el[C.size]) || 100];
        // its own size: the glue only places it (one with no size of its own takes the glue's)
        if (!fill && Number(el.width) > 0 && Number(el.height) > 0) return [own[0], own[1], 'own'];
        if (FLOW.has(el.type)) {
            if (down) return [textHeight(el, cross), cross, 'flow'];
            return [null, null, 'flow']; // a text in a row: a share of what the others leave (below)
        }
        if (KEEPS_RATIO.has(el.type)) {
            const r = aspect(el); // width / height
            let c = cross;
            const alongOf = (cc) => (down ? cc / r : cc * r);
            if (members.length === 1 && length > 0 && alongOf(c) > length) c = down ? length * r : length / r;
            return [alongOf(c), c, 'ratio'];
        }
        return [own[0], cross, 'rigid'];
    });
    // texts in a row: an equal share of the length the others leave
    const flowN = sizes.filter(s => s[0] === null).length;
    if (flowN) {
        const fixed = sizes.reduce((t, s) => t + (s[0] === null ? 0 : s[0]), 0);
        const share = Math.max(40, (length - fixed - gap * (members.length - 1)) / flowN);
        sizes.forEach((s, i) => {
            if (s[0] !== null) return;
            s[0] = share; s[1] = Math.min(cross, textHeight(members[i], share));
        });
    }
    // filled and too long: shrink them together
    const sum = sizes.reduce((t, s) => t + s[0], 0);
    const room = length - gap * (members.length - 1);
    if (fill && sum > room && length > 0) {
        const k = Math.max(0.05, room / sum);
        sizes.forEach(s => { s[0] *= k; if (s[2] === 'ratio') s[1] *= k; });
    }
    const used = sizes.reduce((t, s) => t + s[0], 0) + gap * (members.length - 1);
    const free = Math.max(0, length - used);
    let at = g[A.pos] + (pack === 'center' || (pack === 'spread' && members.length === 1) ? free / 2 : pack === 'end' ? free : 0);
    const step = pack === 'spread' && members.length > 1 ? gap + free / (members.length - 1) : gap;
    members.forEach((el, i) => {
        const [a, c, kind] = sizes[i];
        const cpos = align === 'end' ? g[C.pos] + cross - c : align === 'center' ? g[C.pos] + (cross - c) / 2 : g[C.pos];
        if (kind === 'own') {
            // only moved (its size is its own, as written)
            el[A.pos] = Math.round(at);
            el[C.pos] = Math.round(cpos);
        } else setBox(el, { [A.pos]: at, [A.size]: a, [C.pos]: cpos, [C.size]: c });
        at += a + step;
    });
}

/** Puts one object in a cell (a grid): filled, a text fills it and a figure is as big as fits; else its own size; centred. */
function placeIn(el, cell, fill) {
    if (!fill) {
        el.x = Math.round(cell.x + (cell.width - Number(el.width)) / 2);
        el.y = Math.round(cell.y + (cell.height - Number(el.height)) / 2);
    } else if (KEEPS_RATIO.has(el.type)) {
        const r = aspect(el);
        let w = cell.width;
        let h = w / r;
        if (h > cell.height) { h = cell.height; w = h * r; }
        setBox(el, { x: cell.x + (cell.width - w) / 2, y: cell.y + (cell.height - h) / 2, width: w, height: h });
    } else setBox(el, cell);
}

/**
 * Places what hangs from glues on one slide (or master): each glue's
 * members in order, glues hanging from glues after their own glue.
 * An object whose glue no longer exists becomes free, where it is.
 * A master's glue is arranged here with the slide's objects only (its
 * own were placed with the master).
 */
export function layoutSlide(slide) {
    const glues = gluesOf(slide);
    const els = slide.elements || [];
    const members = new Map(glues.map(g => [g, []]));
    // the layout's nested glues, then the slide's objects, in order
    const fromLayout = glues.filter(g => g.layout);
    fromLayout.filter(g => g.on).forEach(g => { const p = findGlue(fromLayout, g.on); if (p && p !== g) members.get(p).push(g); });
    els.forEach(el => {
        if (!el.on) return;
        const p = findGlue(glues, el.on);
        if (!p || p === el) { delete el.on; return; }
        members.get(p).push(el);
    });
    // roots first (glues hanging from nothing), then down the tree
    const hanging = new Set([...members.values()].flat());
    const done = new Set();
    const queue = glues.filter(g => !hanging.has(g));
    while (queue.length) {
        const g = queue.shift();
        if (done.has(g)) continue;
        done.add(g);
        const list = members.get(g) || [];
        arrange(g, list);
        list.forEach(m => { if (members.has(m)) queue.push(m); });
    }
    // glues hanging in a loop: freed
    els.forEach(el => { if (el.type === 'glue' && el.on && !done.has(el)) delete el.on; });
}

/** Places the hanging objects of every master, then every slide (before formulas: a formula on x still wins). */
export function applyLayouts() {
    const uses = (s) => s.layout || (s.elements || []).some(el => el.type === 'glue' || el.on);
    (state.masters || []).forEach(m => { if (uses(m)) layoutSlide(m); });
    (state.slides || []).forEach(s => { if (uses(s) || masterGlues(s).length) layoutSlide(s); });
}

/** The objects hanging from glue `g` on a slide, in order. */
export function membersOf(slide, g) {
    const glues = gluesOf(slide);
    return (slide.elements || []).filter(el => el.on && findGlue(glues, el.on) === g);
}

/** Does glue `g` hang (directly or not) from `el`? (A glue can't be dropped into its own member.) */
function hangsFrom(slide, g, el) {
    const glues = gluesOf(slide);
    let cur = g;
    const seen = new Set();
    while (cur && cur.on && !seen.has(cur)) {
        seen.add(cur);
        cur = findGlue(glues, cur.on);
        if (cur === el) return true;
    }
    return false;
}

/** The glue under a slide point, for dropping `el`: the smallest whose box holds it, or null. */
export function glueAt(slide, x, y, el = null) {
    let best = null;
    let bestArea = Infinity;
    gluesOf(slide).forEach(g => {
        if (el && (g === el || hangsFrom(slide, g, el))) return;
        const w = Number(g.width) || 0;
        const h = Number(g.height) || 0;
        if (!(x >= g.x && x <= g.x + w && y >= g.y && y <= g.y + h)) return;
        const area = Math.max(1, w) * Math.max(1, h);
        if (area < bestArea) { best = g; bestArea = area; }
    });
    return best;
}

/** The glue a new object goes to: the first of the slide's (own, then layout's, then master's) that takes it. */
export function glueFor(slide, el) {
    return gluesOf(slide).filter(g => g !== el).find(g => accepts(g, el)) || null;
}

/** Element types that can hang from a glue (not connectors, not animations…). */
export function canHang(el) {
    if (!el || el.type === 'animation') return false;
    if (el.type === 'path' && (el.from || el.to)) return false; // attached to shapes: follows them
    return Boolean(ElementRegistry.get(el.type));
}

/** Does the slide's master show the slide's title (a text with \slidetitle)? */
export function masterShowsTitle(slide) {
    const m = masterOf(slide);
    return Boolean(m && (m.elements || []).some(el => /\\slidetitle\b/.test(String(el.content || ''))));
}

/**
 * For writing a slide (core/gl/glformat.js): does `el` take its size from
 * the glue it hangs from (fit:fill)? Then its width / height aren't
 * written; otherwise they are (only its x / y come from the glue).
 * Pure: works from the slide, its layout and the project's masters.
 */
export function sizedByGlue(el, slide, masters = []) {
    if (!el || !el.on || !slide) return false;
    const own = (slide.elements || []).filter(x => x.type === 'glue');
    const layout = slide.layout ? getLayout(slide.layout) : null;
    const isMaster = masters.includes(slide);
    const master = isMaster || slide.master === 'none' ? null : (slide.master && masters.find(m => m.name === slide.master)) || masters[0];
    const glues = [...own, ...(layout ? layout.glues : []), ...(master ? (master.elements || []).filter(x => x.type === 'glue') : [])];
    return sizesMembers(findGlue(glues, el.on));
}
