// ============================================================
// core/reflow.js — A page (types/page/) laid out again for a phone: the
// exported page switches to it when the reader's window is narrower
// than NARROW.below (types/page/export.js). Worked out from the page as it
// is, nothing kept in the file but a page's reflow:no and a glue's
// narrow:row.
//
//   narrowLayout(page, p)   { width, height, boxes: Map(id -> box) },
//                           or null (reflow:no)
//
// The narrow page is NARROW.width wide. Objects side by side (whose
// heights overlap) are put one under the other, left one first; the
// space between rows is kept (within limits). Objects inside a shape
// (a card, a background) stay inside it, laid out the same way. A glue
// going across becomes a column (its breakpoint) unless narrow:row (it
// is then scaled down as it is). Texts, columns and tables take the
// whole width, as tall as their words then; inputs keep their height,
// at most the whole width; the rest (figures, plots, shapes, drawings,
// groups) keep their proportions, scaled down to fit (box.scale: drawn
// at their own size, scaled; their box is where they show). A scroll
// stepper (core/stepper.js) holds the objects whose top left is in it:
// pinned, it and they are scaled down as they are (what takes turns in
// one place stays there); otherwise laid out in it, like a card's.
// A box: { x, y, width, height, scale? } (scale: the size drawn is
// width x height, shown scale times that, from its top left corner).
// No DOM of its own (texts are measured by core/layouts.js).
// ============================================================

import { state } from './state.js';
import { arrange, textHeight, FLOW } from './layouts.js';
import { findGlue } from './gl/glue.js';

export const NARROW = { width: 600, below: 700, margin: 24, gap: 24, maxGap: 72 };

const INPUTS = new Set(['slider', 'checkbox', 'numberbox', 'textbox', 'choice', 'colorkey', 'button']);

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const boxOf = (el) => ({ x: num(el.x), y: num(el.y), width: Math.max(1, num(el.width, 1)), height: Math.max(1, num(el.height, 1)) });
const startsIn = (a, b) => a.x >= b.x - 1 && a.x <= b.x + b.width && a.y >= b.y - 1 && a.y < b.y + b.height;
const inside = (a, b) => a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.width <= b.x + b.width + 2 && a.y + a.height <= b.y + b.height + 2;

/** Does a page reflow for a phone? (yes, unless its .page says reflow:no) */
export function reflows(page) {
    return Boolean(page) && page.reflow !== 'no';
}

/** The page laid out for a narrow window, or null when it doesn't reflow. */
export function narrowLayout(page, p = state) {
    if (!reflows(page)) return null;
    const els = (page.elements || []).filter(el => el.id !== undefined);
    const glues = els.filter(el => el.type === 'glue');
    const membersOf = new Map(glues.map(g => [g, []]));
    const top = [];
    els.forEach(el => {
        const g = el.on ? findGlue(glues, el.on) : null;
        if (g && g !== el) membersOf.get(g).push(el);
        else top.push(el);
    });
    // objects inside a shape (or a scroll stepper): its content (the smallest one holding them)
    const content = new Map();
    const loose = [];
    top.forEach(el => {
        const b = boxOf(el);
        let holder = null;
        top.forEach(s => {
            if (s === el || el.type === 'stepper') return;
            const sb = boxOf(s);
            if (s.type === 'stepper') {
                if (!startsIn(b, sb)) return;
            } else {
                if (s.type !== 'shape' || s.kind === 'line' || s.kind === 'arrow') return;
                if (sb.width * sb.height <= b.width * b.height || !inside(b, sb)) return;
            }
            if (!holder || sb.width * sb.height < boxOf(holder).width * boxOf(holder).height) holder = s;
        });
        if (holder) {
            if (!content.has(holder)) content.set(holder, []);
            content.get(holder).push(el);
        } else loose.push(el);
    });
    const boxes = new Map();
    const ctx = { p, boxes, membersOf, content };
    const end = flow(ctx, loose, { x: 0, y: 0 }, NARROW.margin, 0, NARROW.width - 2 * NARROW.margin);
    return { width: NARROW.width, height: Math.max(1, Math.ceil(end + NARROW.margin)), boxes };
}

/**
 * Lays `items` out one row of the original under the other, from y,
 * x0 to x0 + width; `origin`: the top left of what held them in the
 * original (the page, a shape). Returns the y under the last one.
 */
function flow(ctx, items, origin, x0, y, width) {
    const sorted = [...items].sort((a, b) => num(a.y) - num(b.y) || num(a.x) - num(b.x));
    const rows = [];
    sorted.forEach(el => {
        const b = boxOf(el);
        const row = rows[rows.length - 1];
        // side by side: it starts above the row's bottom (by more than a little)
        if (row && b.y < row.bottom - Math.min(20, b.height / 3)) {
            row.items.push(el);
            row.bottom = Math.max(row.bottom, b.y + b.height);
        } else rows.push({ top: b.y, bottom: b.y + b.height, items: [el] });
    });
    let at = y;
    let prevBottom = origin.y;
    rows.forEach((row, r) => {
        const space = Math.max(0, row.top - prevBottom);
        at += r === 0 ? Math.min(space, NARROW.maxGap) : Math.max(12, Math.min(space, NARROW.maxGap));
        // stacked from one row: aligned alike, centred if the row as a whole was
        const left = Math.min(...row.items.map(el => boxOf(el).x));
        const right = Math.max(...row.items.map(el => boxOf(el).x + boxOf(el).width));
        const centred = isCentred(left, right, origin, ctx.p);
        row.items.sort((a, b) => num(a.x) - num(b.x)).forEach((el, i) => {
            if (i) at += NARROW.gap;
            at += place(ctx, el, origin, x0, at, width, centred);
        });
        prevBottom = row.bottom;
    });
    return at;
}

/** Was left … right centred in what held it (the page, a shape)? */
function isCentred(left, right, origin, p) {
    const holderWidth = origin.width ?? (p.slideWidth || 1200);
    return holderWidth > 0 && Math.abs((left + right) / 2 - origin.x - holderWidth / 2) < holderWidth * 0.05;
}

/** Where a box `w` wide goes across x0 … x0 + width: centred, or at the left. */
function across(centred, x0, width, w) {
    return centred ? x0 + (width - w) / 2 : x0;
}

/** Places one object (and what it holds) at y, in x0 … x0 + width (centred or not); returns its height. */
function place(ctx, el, origin, x0, y, width, centred) {
    const { p, boxes } = ctx;
    const b = boxOf(el);
    if (el.type === 'glue') return placeGlue(ctx, el, x0, y, width, boxes);
    if (el.type === 'stepper') {
        const kids = ctx.content.get(el) || [];
        const k = Math.min(1, width / b.width);
        if (el.pin === 'yes') {
            // as it is, scaled down: its box where it shows (the page's script measures it)
            boxes.set(el.id, { x: x0, y, width: b.width * k, height: b.height * k });
            kids.forEach(kid => scaleAsIs(ctx, kid, b, x0, y, k));
            return b.height * k;
        }
        const end = kids.length ? flow(ctx, kids, { x: b.x, y: b.y, width: b.width }, x0, y, width) : y;
        const h = Math.max(end - y, b.height * k);
        boxes.set(el.id, { x: x0, y, width, height: h });
        return h;
    }
    if (ctx.content.has(el)) {
        // a shape holding objects: they are laid out inside it, it as tall as they need
        const kids = ctx.content.get(el);
        const inset = Math.min(...kids.map(k => Math.min(num(k.x) - b.x, num(k.y) - b.y)));
        const pad = Math.max(8, Math.min(40, Number.isFinite(inset) ? inset : 16));
        const end = flow(ctx, kids, { x: b.x, y: b.y + pad, width: b.width }, x0 + pad, y + pad, width - 2 * pad);
        const h = Math.max(end - y + pad, 2 * pad);
        boxes.set(el.id, { x: x0, y, width, height: h });
        return h;
    }
    if (FLOW.has(el.type)) {
        const h = Math.max(20, textHeight(el, width, p));
        boxes.set(el.id, { x: x0, y, width, height: h });
        return h;
    }
    if (INPUTS.has(el.type)) {
        const w = Math.min(b.width, width);
        boxes.set(el.id, { x: across(centred, x0, width, w), y, width: w, height: b.height });
        return b.height;
    }
    // its proportions kept: scaled down to fit
    const k = Math.min(1, width / b.width);
    const w = b.width * k;
    boxes.set(el.id, scaledBox(across(centred, x0, width, w), y, b, k));
    return b.height * k;
}

/** An object (and what it holds) as it is, k times smaller: `from`'s top left at (x0, y0). */
function scaleAsIs(ctx, el, from, x0, y0, k) {
    const b = boxOf(el);
    ctx.boxes.set(el.id, scaledBox(x0 + (b.x - from.x) * k, y0 + (b.y - from.y) * k, b, k));
    (ctx.content.get(el) || []).forEach(kid => scaleAsIs(ctx, kid, from, x0, y0, k));
    if (el.type === 'glue') (ctx.membersOf.get(el) || []).forEach(m => scaleAsIs(ctx, m, from, x0, y0, k));
}

/** An object drawn at its own size b, shown k times that with its top left at (x, y). */
function scaledBox(x, y, b, k) {
    return k === 1 ? { x, y, width: b.width, height: b.height } : { x, y, width: b.width, height: b.height, scale: k };
}

/**
 * A glue and its members at y, x0 … x0 + width: a column (its members
 * arranged down it, as the glue arranges them), or, narrow:row, the glue
 * as it is scaled down. Returns its height.
 */
function placeGlue(ctx, g, x0, y, width, boxes) {
    const { p, membersOf } = ctx;
    const gb = boxOf(g);
    const members = membersOf.get(g) || [];
    if (g.narrow === 'row') {
        const k = Math.min(1, width / gb.width);
        boxes.set(g.id, scaledBox(x0, y, gb, k));
        const shift = (m) => {
            const mb = boxOf(m);
            boxes.set(m.id, scaledBox(x0 + (mb.x - gb.x) * k, y + (mb.y - gb.y) * k, mb, k));
            if (m.type === 'glue') (membersOf.get(m) || []).forEach(shift);
        };
        members.forEach(shift);
        return gb.height * k;
    }
    // a column: copies arranged (the page keeps its own layout)
    const column = { ...g, x: x0, y, width, height: 1e6, dir: 'down', wrap: 'no', pack: 'start' };
    const copies = members.map(m => {
        const c = { ...m };
        if (m.type === 'glue') {
            c.width = width;
            c.height = placeGlue(ctx, m, x0, 0, width, new Map()); // its height in the column (worked out apart)
        } else if (FLOW.has(m.type)) {
            c.width = width;
            c.height = Math.max(20, textHeight(m, width, p));
        } else if (num(c.width) > width) {
            const k = width / num(c.width);
            c.width = width;
            c.height = num(c.height) * k;
        }
        return c;
    });
    arrange(column, copies, p);
    let bottom = y;
    copies.forEach((c, i) => {
        const m = members[i];
        const mb = boxOf(m);
        const cb = boxOf(c);
        bottom = Math.max(bottom, cb.y + cb.height);
        if (m.type === 'glue') { placeGlue(ctx, m, cb.x, cb.y, cb.width, boxes); return; }
        if (FLOW.has(m.type) || INPUTS.has(m.type)) { boxes.set(m.id, cb); return; }
        boxes.set(m.id, scaledBox(cb.x, cb.y, mb, cb.width / mb.width));
    });
    const h = Math.max(0, bottom - y);
    boxes.set(g.id, { x: x0, y, width, height: h });
    return h;
}
