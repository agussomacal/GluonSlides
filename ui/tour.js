// ============================================================
// ui/tour.js — The spotlight: a light on one part of the window at a
// time, with a few words (Next / Back, Esc to stop). It runs any tour
// (ui/tours.js: the quick tour, "Show me how" tours): runTour(steps,
// { act }) where a step is { do, target, around, title, text }: `do`
// names what to open first (act carries it out: Project settings on a
// tab, a toolbar menu…), `target` what to light up (a selector, or a
// list: the first one shown; none: the middle of the window), `around`
// the target's enclosing element to light up instead. Going back does
// the steps' `do` again from the start, so what a step needs is open.
// In the app the quick tour starts by itself the first time the editor
// opens (preference 'tourSeen').
// ============================================================

import { pref, setPref, loadPrefs, prefsFromApp } from '../core/prefs.js';

let layer = null;
let index = 0;
let list = [];
let act = async () => {};
let onEnd = null;
let busy = 0; // a step's `do` running: a newer move wins

function targetOf(step) {
    for (const sel of [].concat(step.target || [])) {
        let node = document.querySelector(sel);
        if (node && step.around) node = node.closest(step.around) || node;
        const r = node && node.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) return r;
    }
    return null;
}

function place() {
    if (!layer) return;
    const step = list[index];
    const spot = layer.querySelector('.tour-spot');
    const card = layer.querySelector('.tour-card');
    const r = targetOf(step);
    const visible = !!r;
    if (visible) {
        const pad = 6;
        Object.assign(spot.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px` });
    } else {
        Object.assign(spot.style, { left: '50%', top: '40%', width: '0px', height: '0px' });
    }
    card.querySelector('.tour-title').textContent = step.title;
    card.querySelector('.tour-text').textContent = step.text;
    card.querySelector('.tour-count').textContent = `${index + 1} / ${list.length}`;
    card.querySelector('[data-tour="back"]').disabled = index === 0;
    card.querySelector('[data-tour="next"]').textContent = index === list.length - 1 ? 'Done' : 'Next';
    // The card next to the spotlight, where there is room.
    const cw = card.offsetWidth || 340;
    const ch = card.offsetHeight || 160;
    let left = window.innerWidth / 2 - cw / 2;
    let top = window.innerHeight / 2 - ch / 2;
    if (visible) {
        if (r.right + 16 + cw < window.innerWidth) [left, top] = [r.right + 16, r.top];
        else if (r.left - 16 - cw > 0) [left, top] = [r.left - 16 - cw, r.top];
        else if (r.bottom + 16 + ch < window.innerHeight) [left, top] = [r.left + r.width / 2 - cw / 2, r.bottom + 16];
        else [left, top] = [r.left + r.width / 2 - cw / 2, r.top - 16 - ch];
    }
    card.style.left = `${Math.max(8, Math.min(window.innerWidth - cw - 8, left))}px`;
    card.style.top = `${Math.max(8, Math.min(window.innerHeight - ch - 8, top))}px`;
}

export function stopTour() {
    if (!layer) return;
    layer.remove();
    layer = null;
    busy += 1;
    window.removeEventListener('resize', place);
    const end = onEnd;
    onEnd = null;
    if (end) end();
}

const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const doList = (step) => [].concat((step && step.do) || []);

/** Shows step `at`; `replay`: the `do` of every step up to it, in order (going back). */
async function show(at, replay = false) {
    index = at;
    const mine = ++busy;
    const todo = replay ? list.slice(0, at + 1).flatMap(doList) : doList(list[at]);
    // after the click on Next has finished (else "a click elsewhere closes it" shuts what a step opens)
    if (todo.length) await new Promise(r => setTimeout(r, 0));
    for (const what of todo) {
        try { await act(what); } catch (e) { console.warn('tour step:', what, e); }
        if (mine !== busy || !layer) return;
    }
    if (todo.length) await frames();
    if (mine !== busy || !layer) return;
    place();
}

function go(delta) {
    if (index + delta >= list.length) return stopTour();
    const to = Math.max(0, index + delta);
    show(to, delta < 0);
}

/** Whether a tour is showing (and which step: { index, count }). */
export function tourShowing() {
    return layer ? { index, count: list.length } : null;
}

/**
 * Runs `steps` in the spotlight; `act(what)` carries out a step's `do`
 * (awaited), `onEnd()` runs when it stops.
 */
export function runTour(steps, { act: doer = async () => {}, onEnd: end = null } = {}) {
    if (layer) stopTour();
    list = steps;
    act = doer;
    onEnd = end;
    layer = document.createElement('div');
    layer.className = 'tour-layer';
    layer.innerHTML = `
        <div class="tour-spot"></div>
        <div class="tour-card" role="dialog" aria-live="polite">
            <div class="tour-count"></div>
            <h3 class="tour-title"></h3>
            <p class="tour-text"></p>
            <div class="tour-actions">
                <button type="button" class="btn btn-secondary" data-tour="stop">Skip</button>
                <button type="button" class="btn btn-secondary" data-tour="back">Back</button>
                <button type="button" class="btn btn-primary" data-tour="next">Next</button>
            </div>
        </div>`;
    document.body.appendChild(layer);
    layer.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tour]');
        if (!b) return;
        if (b.dataset.tour === 'stop') stopTour();
        else go(b.dataset.tour === 'next' ? 1 : -1);
    });
    window.addEventListener('resize', place);
    show(0);
}

// Keys while the tour shows: → / Enter next, ← back, Esc stop (the editor behind doesn't react).
window.addEventListener('keydown', (e) => {
    if (!layer) return;
    if (['Escape', 'ArrowRight', 'ArrowLeft', 'Enter'].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape') stopTour();
        else go(e.key === 'ArrowLeft' ? -1 : 1);
    }
}, true);

/** The first time the editor opens in the app: the quick tour, once. */
export async function tourOnFirstUse() {
    await loadPrefs();
    if (!prefsFromApp() || pref('tourSeen', false) || layer) return;
    setTimeout(async () => {
        if (!document.getElementById('editor-view')?.classList.contains('active')) return;
        (await import('./tours.js')).startTourById('overview');
        setPref('tourSeen', true);
    }, 400);
}
