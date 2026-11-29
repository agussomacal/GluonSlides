// ============================================================
// core/drawings.js — Big drawings kept out of the slides: a path of more
// than BIG_PATH_POINTS points (an imported outline, a logo, a freehand
// stroke) becomes a definition in the project's drawings library
// (drawings.gl, a macro library: core/macros.js), and the slide keeps one
// line, an instance of it:
//
//   .element.macro {drawing-3} x:120 y:40 width:300 height:180
//
// The same drawing used several times (on several slides, at other
// sizes) is defined once. Done when a talk is imported, and on demand
// (🗂 Project files → Move big drawings to drawings.gl).
// ============================================================

import { state } from './state.js';

export const DRAWINGS_FILE = 'drawings.gl';
export const BIG_PATH_POINTS = 20;

/** What makes two paths the same drawing (wherever and however big they are). */
function signature(el) {
    const r = (v) => Math.round(Number(v) * 1000) / 1000;
    return JSON.stringify({
        points: (el.points || []).map(([a, b]) => [r(a), r(b)]),
        curve: el.curve || '', closed: el.closed || '', fill: el.fill || '', stroke: el.stroke || '',
        strokeWidth: el.strokeWidth || '', dash: el.dash || '', start: el.start || '', end: el.end || '',
        aspect: r((el.width || 1) / (el.height || 1)),
    });
}

/** The big paths of the project: [{ list, index, el }] (slides and masters, top level). */
function bigPaths(min = BIG_PATH_POINTS) {
    const out = [];
    const scan = (list) => (list || []).forEach((el, index) => {
        if (el && el.type === 'path' && !el.data && (el.points || []).length > min) out.push({ list, index, el });
    });
    (state.slides || []).forEach(s => scan(s.elements));
    (state.masters || []).forEach(m => scan(m.elements));
    return out;
}

/** How many paths would move (for the button). */
export function countBigDrawings(min = BIG_PATH_POINTS) {
    return bigPaths(min).length;
}

/**
 * Moves every path above `min` points into the drawings library: each
 * distinct one a definition (drawing-1, drawing-2…), each use an instance
 * in its place (position, size, turn, steps and opacity kept). Returns
 * { moved, defined }.
 */
export function moveBigDrawings({ min = BIG_PATH_POINTS, file = DRAWINGS_FILE } = {}) {
    const found = bigPaths(min);
    if (!found.length) return { moved: 0, defined: 0 };
    state.macros = state.macros || {};
    const known = new Map();
    Object.values(state.macros).forEach(m => {
        if (m.source === file && m.children && m.children.length === 1 && m.children[0].type === 'path') known.set(signature(m.children[0]), m.name);
    });
    let n = 1;
    const freshName = () => { while (state.macros[`drawing-${n}`]) n += 1; return `drawing-${n}`; };
    let defined = 0;
    found.forEach(({ list, index, el }) => {
        const sig = signature(el);
        let name = known.get(sig);
        if (!name) {
            name = freshName();
            const { id, x, y, rotate, step, until, opacity, formulas, name: _n, locked, ...look } = el;
            state.macros[name] = { name, width: el.width, height: el.height, source: file, children: [{ ...look, name: 'outline', x: 0, y: 0 }] };
            known.set(sig, name);
            defined += 1;
        }
        const inst = { type: 'macro', ref: name, id: el.id, x: el.x, y: el.y, width: el.width, height: el.height, overrides: [], extras: [] };
        ['rotate', 'step', 'until', 'opacity', 'locked', 'name'].forEach(k => { if (el[k] !== undefined) inst[k] = el[k]; });
        list[index] = inst;
    });
    state.imports = state.imports || [];
    if (!state.imports.includes(file)) state.imports.push(file);
    return { moved: found.length, defined };
}
