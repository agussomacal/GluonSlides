// ============================================================
// ui/tour.js — The quick tour: a spotlight on each part of the editor
// window in turn, with a few words on what it does (Next / Back, Esc
// to stop). Help → Quick tour starts it; in the app it starts by itself
// the first time the editor opens (preference 'tourSeen'). The same
// spotlight runs guided shows (startShow: a link gluon:show/<id>).
// ============================================================

import { pref, setPref, loadPrefs, prefsFromApp } from '../core/prefs.js';
import { keysFor, display } from '../core/shortcuts.js';

const key = (id) => (keysFor(id)[0] ? display(keysFor(id)[0]) : 'no shortcut');

/** The steps: what to light up (a selector; none: the middle of the window) and what to say. */
function steps() {
    return [
        { title: 'Welcome to GluonSlides', text: 'A quick look around the window: about a minute. Esc stops the tour at any time; Help (?) at the top right starts it again.' },
        { target: '#slides-thumb-list', title: 'Your slides', text: 'Click a slide to edit it, drag to reorder, right-click for more. ↑ / ↓ change slide when nothing is selected. With nothing selected, the panel on the right shows the slide: its section, master slide and speaker notes.' },
        { target: '#editor-toolbar', title: 'Adding things', text: 'Text (its ▾: columns and tables), fields such as the slide number, shapes, lines and arrows, pictures and your macros. Pictures can also be dropped on the window or pasted with Ctrl+V.' },
        { target: '#slide-canvas', title: 'The slide', text: 'Drag to move, handles to resize, the round handle to turn. Double-click a text to write in it: Markdown, $math$ and LaTeX commands such as \\textcolor; selecting words shows a small format bar. Drag a line\'s end onto a shape to attach it.' },
        { target: '.properties-sidebar', title: 'Properties', text: 'Everything about the selected object: position, style, colours, at which step it appears when presenting (builds), and aligning, layers and locking.' },
        { target: '.present-btn', title: 'Presenting', text: `▶ Present (or ${key('presentStart')} from the start) shows the slides full screen; the presenter view adds your notes, the next slide and a timer. HTML and PDF exports are at the bottom left.` },
        { target: '.sidebar-footer', title: 'The project', text: 'Project settings (default fonts and colours, theme colours, styles, slide size), the bibliography, LaTeX macros, night mode.' },
        { target: ['#version-pickers', '.sidebar-footer'], title: 'Languages and versions', text: 'One file can hold several languages (or audiences): Project settings → Versions adds them, the selector in the toolbar chooses the one shown, 🌐 Translations lists every text in each. Help → Show me: languages walks through it.' },
        { target: '#help-menu', title: 'Text underneath', text: `Every project is a readable text file, the .gl file: ${key('glFile')} shows it next to the slide, and editing it changes the slide. Help (?) has the tutorial presentation, the keyboard shortcuts (${key('shortcuts')}, all changeable) and the format's reference.` },
    ];
}

/**
 * Guided shows (a link gluon:show/<id>, Help → Show me): the same
 * spotlight, each step first doing what a user would click (`before`),
 * so the place it lights up is open. A target may be a list (the first
 * one shown); `around` lights up the target's enclosing element instead.
 */
const settings = () => import('./projectSettings.js');
const SHOWS = {
    versions: () => [
        { before: async () => (await settings()).closeProjectSettings(), target: '.sidebar-btn[data-action="open-project-settings"]', title: 'Languages and versions', text: 'Where languages are added, step by step (the show opens things for you; Esc stops it). It starts in Project settings, at the bottom left.' },
        { before: async () => (await settings()).openProjectSettings('versions'), target: '#project-settings-modal .settings-tab[data-tab="versions"]', title: 'Project settings → Versions', text: 'Languages, and other versions such as an audience (general, expert), are declared in Project settings (bottom left), on its Versions tab.' },
        { target: ['#project-settings-modal [data-lang-add]', '#project-settings-modal [data-new-value="lang"]'], around: '.prop-inline', title: 'Adding a language', text: 'Choose the language the file is written in and one to add, then ＋ Language. With languages already there, pick another and ＋ Add. The first value is the default.' },
        { before: async () => (await settings()).closeProjectSettings(), target: '#version-pickers', title: 'The language shown', text: 'This selector in the toolbar chooses the language shown and edited: what you type goes to it, and what isn\'t translated yet shows the default\'s words.' },
        { target: '#translations-btn', title: '🌐 Translations', text: 'Every text in each language in one table: what is missing, Translate (offline, on your computer) for a whole column, ✓ to accept a machine translation, a CSV for a translator.' },
    ],
};

/** Whether `id` is a show (gluon:show/<id>). */
export function hasShow(id) {
    return Object.prototype.hasOwnProperty.call(SHOWS, id);
}

let layer = null;
let index = 0;
let list = [];
let isTour = false;
let busy = 0; // a step's before() running: a newer move wins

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
    window.removeEventListener('resize', place);
    if (isTour) setPref('tourSeen', true);
}

async function show(at) {
    index = at;
    const step = list[at];
    const mine = ++busy;
    if (step.before) {
        try { await step.before(); } catch (e) { console.warn('show step:', e); }
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (mine !== busy || !layer) return;
    }
    place();
}

function go(delta) {
    if (index + delta >= list.length) return stopTour();
    // going back: the steps before it are done again (what they open)
    const to = Math.max(0, index + delta);
    if (delta < 0) {
        const opener = [...list.slice(0, to + 1)].reverse().find(s => s.before);
        if (opener && !list[to].before) opener.before();
    }
    show(to);
}

/** The quick tour. */
export function startTour() {
    run(steps(), true);
}

/** A guided show (gluon:show/<id>); false: no such show. */
export function startShow(id) {
    if (!hasShow(id)) return false;
    run(SHOWS[id](), false);
    return true;
}

function run(steps, tour) {
    if (layer) stopTour();
    list = steps;
    isTour = tour;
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

/** The first time the editor opens in the app: the tour, once. */
export async function tourOnFirstUse() {
    await loadPrefs();
    if (!prefsFromApp() || pref('tourSeen', false) || layer) return;
    setTimeout(() => {
        if (document.getElementById('editor-view')?.classList.contains('active')) startTour();
    }, 400);
}
