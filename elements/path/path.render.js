// ============================================================
// elements/path/path.render.js — Drawing a path as SVG: its points (or
// a data file's columns) through straight segments, a smooth spline or
// Béziers, with arrow and dot ends. Only the render context
// (core/draw.js).
// ============================================================

import { escapeHtml } from '../../core/draw.js';

const MIN_BOX = 1;              // a horizontal line still gets a 1px-tall box
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
const fmt = (v) => String(round(v, 2));

let markerSeq = 0;              // unique SVG marker ids across the page

// ---------- points from a CSV file (data:{data/outline.csv} xcol:… ycol:… yup:yes) ----------

const MAX_FILE_POINTS = 20000;

function columnIndex(t, which, fallback) {
    if (which === undefined || which === '') return fallback;
    const s = String(which).trim();
    if (/^\d+$/.test(s)) return Number(s) - 1;
    const i = (t.header || []).findIndex(h => String(h).trim() === s);
    return i >= 0 ? i : fallback;
}

/** The numbers of a file's two columns as points ([x, y] in its units), or null while it is read (data: rx.data). */
export function filePoints(el, data) {
    const t = el.data ? data(el.data) : null;
    if (!t || t.error || !Array.isArray(t.rows)) return null;
    const numeric = (k) => t.rows.slice(0, 50).every(r => r[k] === undefined || r[k] === '' || Number.isFinite(Number(r[k])));
    const width = Math.max(0, ...t.rows.slice(0, 50).map(r => r.length));
    const nums = Array.from({ length: width }, (_, k) => k).filter(numeric);
    const xi = columnIndex(t, el.xcol, nums[0] ?? 0);
    const yi = columnIndex(t, el.ycol, nums.find(k => k !== xi) ?? 1);
    let pts = t.rows.map(r => [Number(r[xi]), Number(r[yi])]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
    if (pts.length > MAX_FILE_POINTS) { const step = pts.length / MAX_FILE_POINTS; pts = Array.from({ length: MAX_FILE_POINTS }, (_, k) => pts[Math.floor(k * step)]); }
    return pts;
}

/** A path's points as fractions of its box: its own, or its file's fitted to the box (y up unless yup:no). */
export function pointsOf(el, data) {
    if (!el.data) return el.points || [];
    const pts = filePoints(el, data);
    if (!pts || pts.length < 2) return el.points || [];
    const xs = pts.map(p => p[0]);
    const ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const up = el.yup !== 'no';
    return pts.map(([a, b]) => [(a - x0) / ((x1 - x0) || 1), up ? (y1 - b) / ((y1 - y0) || 1) : (b - y0) / ((y1 - y0) || 1)]);
}

/** SVG path data through `pts` ([[x, y], ...] in drawing units). */
export function pathData(pts, { smooth = false, closed = false, bezier = false } = {}) {
    if (pts.length === 0) return '';
    const P = (p) => `${fmt(p[0])},${fmt(p[1])}`;
    // Cubic Bézier: start, then (control, control, end) triples (curved connectors).
    if (bezier && pts.length >= 4 && (pts.length - 1) % 3 === 0) {
        let d = `M${P(pts[0])}`;
        for (let i = 1; i + 2 < pts.length; i += 3) d += ` C${P(pts[i])} ${P(pts[i + 1])} ${P(pts[i + 2])}`;
        return d;
    }
    if (!smooth || pts.length < 3) {
        return `M${pts.map(P).join(' L')}${closed && pts.length > 2 ? ' Z' : ''}`;
    }
    // Catmull-Rom spline through every point, as cubic Béziers.
    const n = pts.length;
    const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${P(pts[0])}`;
    const segments = closed ? n : n - 1;
    for (let i = 0; i < segments; i++) {
        const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
    }
    return closed ? `${d} Z` : d;
}


// ---------- the SVG ----------

function dashArray(el) {
    const w = Number(el.strokeWidth) || 1;
    if (el.dash === 'dashed') return `${fmt(w * 3)} ${fmt(w * 2)}`;
    if (el.dash === 'dotted') return `0 ${fmt(w * 2)}`;
    return '';
}

function markerDef(id, kind, color) {
    if (kind === 'arrow') {
        return `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4"`
            + ` orient="auto-start-reverse" markerUnits="strokeWidth">`
            + `<path d="M0,0 L10,5 L0,10 z" fill="${escapeHtml(color)}"/></marker>`;
    }
    if (kind === 'dot') {
        return `<marker id="${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3"`
            + ` markerUnits="strokeWidth"><circle cx="5" cy="5" r="5" fill="${escapeHtml(color)}"/></marker>`;
    }
    return '';
}

/** Complete <svg> markup for a path element. */
export function svgMarkup(el, rx, { interactive = false } = {}) {
    const w = el.width || MIN_BOX;
    const h = el.height || MIN_BOX;
    const pts = pointsOf(el, rx.data).map(([fx, fy]) => [fx * w, fy * h]);
    const closed = el.closed === 'yes';
    const d = pathData(pts, { smooth: el.curve === 'smooth', bezier: el.curve === 'bezier', closed });
    const stroke = el.stroke || '#0f172a';
    const sw = Number(el.strokeWidth) || 1;
    // "None" in the color picker is stored as transparent: same as no fill.
    const fill = closed && el.fill && el.fill !== 'none' && el.fill !== 'transparent' ? el.fill : 'none';

    let defs = '';
    let markers = '';
    if (!closed) {
        const seq = ++markerSeq;
        for (const [end, kind] of [['start', el.start], ['end', el.end]]) {
            if (kind !== 'arrow' && kind !== 'dot') continue;
            const id = `gl-m${seq}-${end}`;
            defs += markerDef(id, kind, stroke);
            markers += ` marker-${end}="url(#${id})"`;
        }
    }
    const dash = dashArray(el);
    const visible = `<path d="${d}" fill="${escapeHtml(fill)}" stroke="${escapeHtml(stroke)}" stroke-width="${fmt(sw)}"`
        + ` stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}${markers}/>`;
    // A wide invisible copy of the stroke makes thin lines easy to click.
    const hit = interactive
        ? `<path class="path-hit" d="${d}" fill="${fill === 'none' ? 'none' : 'transparent'}" stroke="transparent"`
            + ` stroke-width="${fmt(Math.max(16, sw + 12))}" pointer-events="${fill === 'none' ? 'stroke' : 'all'}"/>`
        : '';
    return `<svg class="path-svg" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"`
        + ` viewBox="0 0 ${fmt(w)} ${fmt(h)}" preserveAspectRatio="none"`
        + ` style="position:absolute; left:0; top:0; overflow:visible; pointer-events:none;">`
        + `${defs ? `<defs>${defs}</defs>` : ''}${visible}${hit}</svg>`;
}


export const PathRender = {
    className: 'element-path', // the box's class (text-styles.css)
    /** ctx.interactive: on the canvas (only the stroke catches clicks, a wide invisible copy of it). */
    renderDom(domEl, el, { rx, context }) {
        const interactive = context === 'canvas';
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        // Only the stroke (or fill) is clickable, not the empty box.
        if (interactive) domEl.style.pointerEvents = 'none';
        domEl.innerHTML = svgMarkup(el, rx, { interactive });
    },

    exportStyle() {
        return 'background-color:transparent; border:none; overflow:visible;';
    },

    // a connector to shapes that follow the variables: redrawn in the export as they move
    exportAttrs(el, { rx }) {
        const spec = rx.connector(el);
        return spec ? ` data-glconnect="${escapeHtml(JSON.stringify(spec))}"` : '';
    },

    exportInner(el, { rx }) {
        return svgMarkup(el, rx);
    },
};
