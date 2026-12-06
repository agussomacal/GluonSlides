// ============================================================
// core/stepper.js — A page's scroll steppers (elements/stepper): a
// stretch of the page that counts steps as the reader scrolls through
// it, and moves variables with it (its lines, as an animation's over
// time: "k: 0.5 -> 4", "n = step"). Shared by the editor, the export
// (types/page/export.js) and the phone layout (core/reflow.js). No DOM.
//
//   stepperOf(el, page)       the stepper an object is in (its top left
//                             inside it; the smallest), or null
//   stepperMembers(st, page)  the objects in it
//   stepAt(st, p)             its step at progress p (0 … 1): 1 … steps
//   stepperValues(st, p, vars) { name: value } its lines give at p
// ============================================================

import { animationAt } from './liveEngine.js';

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** How many steps it counts (at least 1). */
export function stepperSteps(st) {
    return Math.max(1, Math.round(num(st && st.steps, 3)));
}

const contains = (st, el) => {
    const x = num(el.x), y = num(el.y);
    return x >= num(st.x) - 1 && x <= num(st.x) + num(st.width) && y >= num(st.y) - 1 && y < num(st.y) + num(st.height);
};

/** The stepper object `el` is in (its top left inside it; the smallest one), or null. */
export function stepperOf(el, page) {
    if (!el || el.type === 'stepper') return null;
    let best = null;
    (page && page.elements || []).forEach(st => {
        if (st.type !== 'stepper' || !contains(st, el)) return;
        if (!best || num(st.width) * num(st.height) < num(best.width) * num(best.height)) best = st;
    });
    return best;
}

/** The objects in stepper `st`. */
export function stepperMembers(st, page) {
    return (page && page.elements || []).filter(el => stepperOf(el, page) === st);
}

/** Its step at progress p (0: the reading line at its top, 1: at its bottom): 1 … steps. */
export function stepAt(st, p) {
    const n = stepperSteps(st);
    return Math.min(n, Math.max(1, Math.floor(Math.max(0, p) * n) + 1));
}

/** What the player is given (types/page/export.js, export/html.js). */
export function stepperSpec(st) {
    return { id: st.id, steps: stepperSteps(st), pin: st.pin === 'yes', tracks: st.tracks || '' };
}

/** The values its lines give at progress p: t and p the progress (0 … 1), step its step. */
export function stepperValues(spec, p, vars = {}) {
    const step = Math.min(spec.steps, Math.max(1, Math.floor(Math.max(0, p) * spec.steps) + 1));
    return animationAt({ tracks: spec.tracks, duration: 1, easing: 'linear', repeat: 'once' }, Math.min(1, Math.max(0, p)), { ...vars, step }).values;
}
